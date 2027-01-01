#!/usr/bin/env python3
"""本地语音转写助手：POST /transcribe (audio body) -> {text, lang}
用 faster-whisper 本地转写（v4.6.0 提速：默认 base int8+beam1+VAD+所选语种提示，
不再自动识别语种——实测自动识别让转写翻倍；质量太差才自动识别兜底重跑。
音频内存解码不落临时文件、不起 ffmpeg 窗口。环境变量 DFY_WHISPER_MODEL=small 可换更准模型。
启动: 双击 启动语音助手.vbs（完全静默后台+开机自启，日志 helper.log）；
命令行: voice-helper.py --status / --stop / --check-update / --update
"""
import json, subprocess, tempfile, os, wave, time, hashlib, sys, re, io, shutil, zipfile
import urllib.request, urllib.parse, urllib.error, ssl, socket
from datetime import datetime
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed, wait, FIRST_COMPLETED

VERSION = "5.6.8"
_CPU = os.cpu_count() or 4
# 实测(慢速4核VM,真实语音9/19/32秒)：base+俄文提示+VAD 1.2-1.4s；small+自动识别 5.6-10s
MODEL_NAME = os.environ.get("DFY_WHISPER_MODEL") or "base"  # v4.6.0 默认 base：small 实测慢3倍，目标总耗时3-5秒
# 门外贸俄文提示词：帮模型认准行业词/数字/地名，减少同音误转（语言仍自动检测，英/乌兹别克语音不受限）
# 实测短提示词比长提示词又快又准（长提示词每段都要多解码）
# v5.6.8 门业/物流词汇提示扩充：帮转写认准行业词，减少同音误转带偏翻译
INITIAL_PROMPT = os.environ.get("DFY_WHISPER_PROMPT",
    "Двери стальные входные, бронированная дверь, турецкий замок, электронный замок, "
    "ручка, петли, толщина стального листа, дверная коробка, дверное полотно, образцы, "
    "цена за штуку в долларах, количество, размер, дверной проём, скидка, каталог, "
    "контейнер, загрузка контейнера, тоннаж, фура, железнодорожная доставка, таможня, "
    "растаможка, отгрузка, оплата, предоплата, остаток, завод в Китае, опт, розница, "
    "Алматы, Ташкент, Бишкек, Душанбе, Ашхабад.")
_model = None
_model_lock = threading.Lock()
_model_ready = False
_model_error = ""
_cache = OrderedDict()  # sha256(audio) -> {text, lang}，同条语音不重复转写
_cache_lock = threading.Lock()
_CACHE_MAX = 200
_CREATE_NO_WINDOW = 0x08000000 if os.name == "nt" else 0
def _no_window_kwargs(detached=False):
    """Windows 下所有子进程都不弹控制台窗口（pythonw 拉起 ffmpeg/pip 也一样）。"""
    if os.name != "nt":
        return {"start_new_session": True} if detached else {}
    flags = _CREATE_NO_WINDOW
    if detached:
        flags |= 0x00000208  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
    return {"creationflags": flags}

def _ensure_deps():
    """首次运行静默装转写组件（无窗口），装好前 health 显示模型加载中。"""
    pkgs = []
    try:
        import certifi  # noqa: F401  更新抓取的 CA 包（Mac python.org 版常缺系统证书链）
    except Exception:
        pkgs.append("certifi")
    try:
        import av, faster_whisper  # noqa: F401
        if int(str(av.__version__).split(".")[0]) >= 19:
            pkgs.append("av==18.1.1")
    except Exception:
        pkgs += ["faster-whisper==1.2.1", "av>=14,<19", "huggingface-hub<1.0"]
    if not pkgs:
        return True
    print("installing transcription components silently: " + " ".join(pkgs), flush=True)
    try:
        subprocess.run([sys.executable, "-m", "pip", "install", "--quiet",
                        "--disable-pip-version-check", "--upgrade"] + pkgs,
                       check=True, stdin=subprocess.DEVNULL, **_no_window_kwargs())
        print("transcription components ready", flush=True)
        return True
    except Exception as e:
        print(f"component install failed: {e}", flush=True)
        return False

def _install_autostart():
    """开机自启走注册表 Run 键 + pythonw，登录时完全无窗口（不再用快捷方式）。"""
    if os.name != "nt":
        return
    try:
        import winreg
        exe = sys.executable or "pythonw.exe"
        if exe.lower().endswith("python.exe"):
            cand = exe[:-len("python.exe")] + "pythonw.exe"
            if os.path.isfile(cand):
                exe = cand
        cmd = f'"{exe}" "{os.path.join(BASE_DIR, "voice-helper.py")}" --background'
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
                            r"Software\Microsoft\Windows\CurrentVersion\Run",
                            0, winreg.KEY_SET_VALUE) as key:
            winreg.SetValueEx(key, "WhatsApp Voice Helper", 0, winreg.REG_SZ, cmd)
        # 旧版 Startup 快捷方式删掉，避免登录时双开（单实例也会挡，但干净点）
        lnk = os.path.join(os.environ.get("APPDATA", ""),
                           r"Microsoft\Windows\Start Menu\Programs\Startup\WhatsApp Voice Helper.lnk")
        if os.path.isfile(lnk):
            os.remove(lnk)
    except Exception as e:
        print(f"autostart install failed: {e}", flush=True)

def _remove_autostart():
    if os.name != "nt":
        return
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,
                            r"Software\Microsoft\Windows\CurrentVersion\Run",
                            0, winreg.KEY_SET_VALUE) as key:
            winreg.DeleteValue(key, "WhatsApp Voice Helper")
    except Exception:
        pass
def _patch_av():
    # PyAV>=19 removed metadata_errors kwarg that faster-whisper 1.2.1 passes to av.open()
    try:
        import av
        if not getattr(av.open, "_dfy_patched", False):
            _orig = av.open
            def _open(*a, **kw):
                kw.pop("metadata_errors", None)
                return _orig(*a, **kw)
            _open._dfy_patched = True
            av.open = _open
    except Exception:
        pass

def model():
    global _model, _model_ready, _model_error
    with _model_lock:
        if _model is None:
            _patch_av()
            from faster_whisper import WhisperModel
            last = None
            for attempt in range(3):  # model download can fail transiently
                try:
                    # 并行度按模型分：base 轻量3并行；small 重，2并行+每worker多线程，
                    # 避免多条抢CPU互相拖慢（实测 small 3并行比顺序还慢）
                    if MODEL_NAME == "base":
                        # 实测 base 2线程x2worker 分段并行最快；核多给4线程
                        threads, workers = (2 if _CPU <= 4 else 4), 2
                    else:
                        threads, workers = min(6, max(4, _CPU // 2)), 1
                    _model = WhisperModel(MODEL_NAME, device="cpu", compute_type="int8",
                                          cpu_threads=threads, num_workers=workers)
                    break
                except Exception as e:
                    last = e
                    print(f"model load failed (attempt {attempt+1}/3): {e}", flush=True)
                    time.sleep(3 * (attempt + 1))
            if _model is None:
                _model_error = str(last)
                raise last
            _model_ready = True
            _model_error = ""
    return _model

def _preload():
    t0 = time.time()
    try:
        _ensure_deps()
        try:
            import av  # noqa: F401  (warm decode import, first voice no delay)
        except Exception:
            pass
        model()
        # 预热一次推理，首条语音不用等图优化
        import numpy as np
        _warm = (np.random.default_rng(7).standard_normal(16000 * 3) * 0.05).astype(np.float32)
        list(_model.transcribe(_warm, beam_size=1, language="ru",
                               initial_prompt=INITIAL_PROMPT, vad_filter=True)[0])
        print(f"model {MODEL_NAME} ready in {time.time()-t0:.1f}s", flush=True)
    except Exception as e:
        print(f"model preload failed: {e}", flush=True)

def _normalize(audio):
    import numpy as np
    audio = np.ascontiguousarray(audio, dtype=np.float32)
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if 0.01 < peak < 0.7:  # 录得小声时放大，转写更准；已够响不动
        audio = audio * (0.95 / peak)
    return audio

def decode_audio_bytes(data):
    """内存解码到 16kHz mono float32：PyAV 直解 ogg/opus，不落临时文件、
    不起 ffmpeg 进程（省启动开销，也不会在 Windows 闪控制台窗口）。"""
    import numpy as np
    try:
        import av
        _patch_av()
        container = av.open(io.BytesIO(data))
        stream = container.streams.audio[0]
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        chunks = []
        for frame in container.decode(stream):
            for out in resampler.resample(frame):
                chunks.append(out.to_ndarray().reshape(-1))
        for out in resampler.resample(None):
            chunks.append(out.to_ndarray().reshape(-1))
        if chunks:
            return _normalize(np.concatenate(chunks).astype(np.float32) / 32768.0)
        raise ValueError("no audio frames")
    except Exception:
        # 兜底：ffmpeg 管道解码（同样无窗口、无临时文件）
        r = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "s16le",
             "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", "pipe:1"],
            input=data, capture_output=True, check=True, **_no_window_kwargs())
        return _normalize(np.frombuffer(r.stdout, dtype=np.int16).astype(np.float32) / 32768.0)

_LANGS = {"ru", "en", "uz", "kk", "ky", "tg", "tr", "az", "ar", "fa", "ur",
          "es", "pt", "fr", "de", "zh"}
_PROMPT_LANGS = {"ru", "kk", "ky", "tg", "uz"}

def _run_transcribe(audio, language):
    kw = {}
    if language in _PROMPT_LANGS or language is None:
        kw["initial_prompt"] = INITIAL_PROMPT
    # v5.6.5：beam1 转写错词多（большинку/кодидовой），改 beam5 择优，base 模型仍够快
    segs, info = model().transcribe(
        audio, beam_size=5, best_of=5, temperature=0,
        language=language,  # 所选语种直转；None=自动识别（慢一倍，只作兜底）
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 300, "speech_pad_ms": 200},
        condition_on_previous_text=False, without_timestamps=True, **kw)
    seg_list = list(segs)
    text = "".join(s.text for s in seg_list).strip()
    dur = sum(max(0.1, (s.end or 0) - (s.start or 0)) for s in seg_list) or 1.0
    logp = sum(s.avg_logprob * max(0.1, (s.end or 0) - (s.start or 0))
               for s in seg_list) / dur if seg_list else -9.0
    nospeech = sum(s.no_speech_prob * max(0.1, (s.end or 0) - (s.start or 0))
                   for s in seg_list) / dur if seg_list else 1.0
    comp = max((getattr(s, "compression_ratio", 0) or 0) for s in seg_list) if seg_list else 0
    return text, info.language, logp, nospeech, comp

def transcribe_audio(data, hint):
    """返回 (result, decode_ms, transcribe_ms)。hint 为扩展所选语种；
    质量太差（多半语种对不上）才自动识别重跑，正常语音走快速通道。"""
    t0 = time.time()
    audio = decode_audio_bytes(data)
    decode_ms = int((time.time() - t0) * 1000)
    t1 = time.time()
    language = hint if hint in _LANGS else None
    text, lang, logp, nospeech, comp = _run_transcribe(audio, language)
    fallback = False
    # 低置信（听不清/语种对不上）自动识别重跑一次择优；仍低置信标 uncertain，
    # 前端明示「听不清/不确定」不把猜的当准的
    if not text or logp < -0.85 or nospeech > 0.5 or comp > 2.4:
        text2, lang2, logp2, nospeech2, comp2 = _run_transcribe(audio, None)
        if text2 and (not text or logp2 > logp):
            text, lang, logp, nospeech, comp, fallback = text2, lang2, logp2, nospeech2, comp2, True
    uncertain = bool(not text or logp < -0.85 or nospeech > 0.5 or comp > 2.4)
    ms = int((time.time() - t1) * 1000)
    return ({"text": text, "lang": lang, "hint": language or "auto",
             "fallback": fallback, "uncertain": uncertain,
             "confidence": round(float(logp), 3)}, decode_ms, ms)

# ---------- v3.8 自动更新 ----------
# 原理：读同目录 update-source.json 里的 manifest_url（一个固定网址的 version.json）。
# version.json 两种模式：files 逐文件清单（每项 path/url/sha256，逐个下载校验）
# 或旧 zip_url 整包模式；有新版就下载、备份旧文件、覆盖 extension/helper。
# v3.9.1：raw.githubusercontent 在国内 SSL 超时，改走 jsDelivr 镜像；旧配置里的
# raw 地址自动迁移，查更新/下载时 jsDelivr 与 raw 双路回退。
# 没有固定网址就无法自动更新（临时下载链接会过期），manifest_url 留空时本功能关闭、不报错。
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(BASE_DIR, "update-source.json")

# ---------- v3.9 后台运行：日志文件 + 单实例 + 状态/停止 ----------
LOG_PATH = os.path.join(BASE_DIR, "helper.log")
PID_PATH = os.path.join(BASE_DIR, "helper.pid")
_STARTED_AT = datetime.now().isoformat(timespec="seconds")

def _setup_log():
    """后台(pythonw 无控制台)运行时把 print/报错写到 helper.log，方便排查。"""
    try:
        if os.path.exists(LOG_PATH) and os.path.getsize(LOG_PATH) > 2 * 1024 * 1024:
            os.replace(LOG_PATH, LOG_PATH + ".old")  # 日志封顶约2MB，旧的留一份
    except Exception:
        pass
    f = open(LOG_PATH, "a", encoding="utf-8", buffering=1)
    sys.stdout = f
    sys.stderr = f

def _health(timeout=2):
    """查本机助手是否在跑，返回 health dict 或 None。"""
    try:
        req = urllib.request.Request("http://127.0.0.1:8765/health",
                                     headers={"User-Agent": "dfy-voice-helper/" + VERSION})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return None

def _cli_status(quiet=False):
    h = _health()
    if not h:
        if not quiet:
            print("语音助手没有运行。双击「启动语音助手.vbs」启动一次即可（完全静默，不弹窗口）"
                  "（后台运行，不用留黑窗口，以后开机自动启动）。")
        return 1
    if not quiet:
        print(f"语音助手正在后台运行：v{h.get('version')}，模型 {h.get('model')}"
              f"（{'已就绪' if h.get('model_ready') else '加载中'}），"
              f"进程号 {h.get('pid')}，启动于 {h.get('started_at')}。")
        print("不用开黑窗口；要停就双击「停止语音助手.bat」，日志在 helper.log。")
        if h.get("model_error"):
            print("模型报错：" + str(h["model_error"])[:200])
    return 0

def _cli_stop():
    _remove_autostart()
    if not _health():
        print("语音助手本来就没在运行。")
        return 0
    try:
        req = urllib.request.Request("http://127.0.0.1:8765/shutdown", data=b"{}",
                                     headers={"Content-Type": "application/json"},
                                     method="POST")
        with urllib.request.urlopen(req, timeout=5) as r:
            r.read()
    except Exception as e:
        print("停止请求失败：" + str(e)[:160]); return 1
    for _ in range(20):
        if not _health(timeout=1):
            print("语音助手已停止。")
            return 0
        time.sleep(0.5)
    print("已发停止请求，但助手还在响应，请稍等再查状态。")
    return 1
_update_cache = {"at": 0, "data": None}
_update_lock = threading.Lock()
# v4.0.1 更新进度：扩展点「更新」后轮询 /update/status 显示阶段/文件数/百分比
_update_progress = {"phase": "idle", "percent": 0, "message": "", "done": 0,
                    "total": 0, "current": "", "error": "", "result": None,
                    "started_at": 0, "updated_at": 0}
_progress_lock = threading.Lock()

def _set_progress(phase, percent, message, done=None, total=None, current=None,
                  error="", result=None):
    now = time.time()
    with _progress_lock:
        if phase == "checking" and _update_progress["phase"] not in ("checking",):
            _update_progress["started_at"] = now
        _update_progress.update(phase=phase, percent=max(0, min(100, int(percent))),
                                message=message, error=error, result=result,
                                updated_at=now)
        if done is not None: _update_progress["done"] = done
        if total is not None: _update_progress["total"] = total
        if current is not None: _update_progress["current"] = current
        snap = dict(_update_progress)
    print(f"update progress: {phase} {snap['percent']}% {message}", flush=True)
    return snap

def update_progress():
    with _progress_lock:
        return dict(_update_progress)

class UpdateError(Exception):
    pass

def _ver_tuple(v):
    parts = []
    for x in str(v or "").strip().lstrip("vV").split("."):
        m = re.match(r"\d+", x)
        parts.append(int(m.group()) if m else 0)
    return tuple(parts) or (0,)

def _mirror_url(url):
    """raw.githubusercontent <-> jsDelivr 镜像互转；转不了返回 ''。"""
    m = re.match(r"https://raw\.githubusercontent\.com/([^/]+)/([^/]+)/([^/]+)/(.+)$", url or "")
    if m:
        return "https://cdn.jsdelivr.net/gh/%s/%s@%s/%s" % m.groups()
    m = re.match(r"https://cdn\.jsdelivr\.net/gh/([^/]+)/([^@/]+)@([^/]+)/(.+)$", url or "")
    if m:
        return "https://raw.githubusercontent.com/%s/%s/%s/%s" % m.groups()
    return ""

_JSDELIVR_HOSTS = ("cdn.jsdelivr.net", "gcore.jsdelivr.net",
                   "testingcf.jsdelivr.net", "fastly.jsdelivr.net")
# v4.6.2：jsDelivr @main 分支->commit 映射各节点可停旧版数小时（purge 还限流），
# 只靠它查不到新版。加新鲜分支镜像（实测发版后立刻是最新）+ 唯一清单名探测。
_FRESH_MIRRORS = (
    "https://raw.githack.com/{o}/{r}/{ref}/{path}",
    "https://cdn.statically.io/gh/{o}/{r}/{ref}/{path}",
    "https://gh-proxy.com/https://raw.githubusercontent.com/{o}/{r}/{ref}/{path}",
)

def _url_candidates(url):
    """下载候选：多个 jsDelivr 边缘节点 + raw 兜底。
    实测 cdn 主节点 @main 分支缓存可停在旧版数小时，而 gcore/testingcf/fastly
    往往已刷新——多路并行查、取最高版本，才不会漏新版。"""
    out = []
    m = re.match(r"https://(?:cdn|gcore|testingcf|fastly)\.jsdelivr\.net/gh/([^/]+)/([^@/]+)@([^/]+)/(.+)$", url or "")
    if not m:
        m2 = re.match(r"https://raw\.githubusercontent\.com/([^/]+)/([^/]+)/([^/]+)/(.+)$", url or "")
        if m2: m = m2
    if m:
        owner, repo, ref, path = m.groups()
        for host in _JSDELIVR_HOSTS:
            out.append(f"https://{host}/gh/{owner}/{repo}@{ref}/{path}")
        for tpl in _FRESH_MIRRORS:
            out.append(tpl.format(o=owner, r=repo, ref=ref, path=path))
        out.append(f"https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}")
    for u in (url, _mirror_url(url)):
        if u and u not in out:
            out.append(u)
    return out

def _next_versions(cur):
    """当前版之后可能发布的版本号（唯一清单名探测用）：补丁+1..+3、小版+1、大版+1。"""
    t = list(_ver_tuple(cur)) + [0, 0, 0]
    a, b, c = t[0], t[1], t[2]
    return [(a, b, c + i) for i in (1, 2, 3)] + [(a, b + 1, 0), (a + 1, 0, 0)]

def _manifest_candidates(url, cur=None):
    """清单候选（多路并行、取最高版本）：
    1) 新鲜分支镜像 update.json/version.json（githack/statically/gh-proxy/raw，发版即最新）；
    2) 唯一清单名 update-<版本号数字>.json 探测下一版（新文件名无旧缓存）；
    3) release-<数字> 分支上的 update.json（新分支名无旧映射缓存）；
    4) jsDelivr 四节点 @main（可能停旧版，只作兜底）。"""
    out = []
    def add(u):
        if u and u not in out:
            out.append(u)
    m = re.match(r"https://(?:cdn|gcore|testingcf|fastly)\.jsdelivr\.net/gh/([^/]+)/([^@/]+)@([^/]+)/(.+)$", url or "")
    if not m:
        m = re.match(r"https://raw\.githubusercontent\.com/([^/]+)/([^/]+)/([^/]+)/(.+)$", url or "")
    if not m:
        for u in _url_candidates(url):
            add(u)
        return out
    owner, repo, ref, _path = m.groups()
    names = ["update.json", "version.json"]
    # 1) 新鲜镜像优先
    for name in names:
        for tpl in _FRESH_MIRRORS:
            add(tpl.format(o=owner, r=repo, ref=ref, path=name))
        add(f"https://raw.githubusercontent.com/{owner}/{repo}/{ref}/{name}")
    # 2)+3) 唯一清单名 / 唯一分支名探测下一版
    if cur:
        for v in _next_versions(cur):
            digits = "".join(str(x) for x in v)
            uname = f"update-{digits}.json"
            for tpl in _FRESH_MIRRORS:
                add(tpl.format(o=owner, r=repo, ref=ref, path=uname))
            add(f"https://cdn.jsdelivr.net/gh/{owner}/{repo}@{ref}/{uname}")
            add(f"https://cdn.jsdelivr.net/gh/{owner}/{repo}@release-{digits}/update.json")
            add(f"https://raw.githack.com/{owner}/{repo}/release-{digits}/update.json")
    # 4) jsDelivr @main 兜底
    for name in names:
        for host in _JSDELIVR_HOSTS:
            add(f"https://{host}/gh/{owner}/{repo}@{ref}/{name}")
    return out

def _cache_bust(url):
    if not re.match(r"^https?://", url or ""):
        return url
    sep = "&" if "?" in url else "?"
    return f"{url}{sep}t={int(time.time() * 1000)}"

def load_update_config():
    cfg = {}
    try:
        with open(CONFIG_PATH, encoding="utf-8") as f:
            cfg = json.load(f)
    except Exception:
        cfg = {}
    url = os.environ.get("DFY_UPDATE_MANIFEST_URL") or cfg.get("manifest_url") or ""
    url = str(url).strip()
    # 旧配置是 raw 地址时自动迁移到 jsDelivr（原地址仍作回退候选）
    if "raw.githubusercontent.com" in url and _mirror_url(url):
        url = _mirror_url(url)
    # 本仓库清单改名 update.json：version.json 的 jsDelivr @main 缓存可能长达12小时不刷新
    if "ziboyang999-bot/whatsapp-translate" in url and url.endswith("/version.json"):
        url = url[:-len("version.json")] + "update.json"
    return {"manifest_url": url,
            "extension_dir": str(cfg.get("extension_dir") or "").strip()}

def find_extension_dir(cfg=None):
    cfg = cfg or load_update_config()
    cands = []
    if cfg.get("extension_dir"):
        d = cfg["extension_dir"]
        cands.append(d if os.path.isabs(d) else os.path.join(BASE_DIR, d))
    cands += [os.path.join(os.path.dirname(BASE_DIR), "extension"),
              os.path.join(BASE_DIR, "extension")]
    for d in cands:
        d = os.path.normpath(d)
        if os.path.isfile(os.path.join(d, "manifest.json")):
            return d
    return os.path.normpath(cands[0]) if cands else None

def _installed_version_file():
    return os.path.join(BASE_DIR, ".installed-version")

def current_extension_version(ext_dir=None):
    """已装版本取最大者：磁盘 manifest / 助手自身版本 / 持久化已装记录。
    原地更新后助手未重启、manifest 读不到时也不把刚装好的版本当新版。"""
    ext_dir = ext_dir or find_extension_dir()
    cands = [VERSION]
    try:
        with open(os.path.join(ext_dir, "manifest.json"), encoding="utf-8") as f:
            cands.append(str(json.load(f).get("version") or ""))
    except Exception:
        pass
    try:
        with open(_installed_version_file(), encoding="utf-8") as f:
            cands.append(f.read().strip())
    except Exception:
        pass
    return max([c for c in cands if c], key=_ver_tuple)

# ---------- v5.2.1 更新抓取：证书/代理/curl 兜底 ----------
# Mac 实测问题：Chrome 能上网、扩展能翻译，但 helper 用 urllib 抓更新清单
# 全部失败且只报 <urlopen err…>。常见根因：python.org 版 Python 缺 CA 证书链
# （没跑 Install Certificates.command）、系统代理/PAC 未被 urllib 使用、
# 本地防火墙/DNS。修复：certifi CA + 系统代理(getproxies，含 macOS 系统设置)
# + 环境代理；urllib 失败再用系统 curl 兜底（参数数组、超时、大小上限、
# 证书校验不关、继承代理环境）。绝不关闭证书校验（无 -k/--insecure）。
_ssl_ctx = None
def _ssl_context():
    global _ssl_ctx
    if _ssl_ctx is None:
        try:
            import certifi
            _ssl_ctx = ssl.create_default_context(cafile=certifi.where())
        except Exception:
            _ssl_ctx = ssl.create_default_context()  # 系统证书路径
    return _ssl_ctx

def _proxy_map():
    """环境代理优先，其次系统代理（macOS 系统设置/Windows 注册表，urllib 内置读取）。
    PAC 自动代理脚本 urllib 读不了——那种环境靠 curl 兜底+手动包。"""
    proxies = {}
    try:
        proxies.update(urllib.request.getproxies() or {})
    except Exception:
        pass
    for scheme in ("https", "http"):
        for key in (scheme + "_proxy", scheme.upper() + "_PROXY"):
            v = os.environ.get(key)
            if v:
                proxies[scheme] = v
                break
    return {k: v for k, v in proxies.items() if v and k in ("http", "https")}

def _classify_fetch_error(e):
    """把抓取异常分类成 (kind, 中文说明)。kind: cert/dns/proxy/timeout/http/connect/other"""
    if isinstance(e, urllib.error.HTTPError):
        return "http", f"HTTP {e.code}"
    reason = getattr(e, "reason", e)
    text = f"{type(reason).__name__}: {reason}"
    low = text.lower()
    if isinstance(reason, ssl.SSLCertVerificationError) or "certificate" in low:
        return "cert", "证书校验失败"
    if isinstance(reason, socket.gaierror) or "getaddrinfo" in low or "name or service" in low \
            or "nodename nor servname" in low:
        return "dns", "DNS 解析失败"
    if "proxy" in low:
        return "proxy", "代理连接失败"
    if isinstance(reason, (TimeoutError, socket.timeout)) or "timed out" in low or "timeout" in low:
        return "timeout", "连接超时"
    if isinstance(reason, (ConnectionRefusedError, ConnectionResetError)) \
            or "connection refused" in low or "connection reset" in low or "eof occurred" in low:
        return "connect", "连接被拒/中断"
    return "other", text[:160]

class FetchError(UpdateError):
    def __init__(self, kind, detail):
        super().__init__(detail)
        self.kind = kind
        self.detail = detail

def _curl_path():
    if sys.platform == "darwin" and os.path.isfile("/usr/bin/curl"):
        return "/usr/bin/curl"
    return shutil.which("curl.exe") or shutil.which("curl")

_CURL_KIND = {60: ("cert", "证书校验失败"), 6: ("dns", "DNS 解析失败"),
              5: ("proxy", "代理连接失败"), 97: ("proxy", "代理连接失败"),
              28: ("timeout", "连接超时"), 7: ("connect", "连接被拒/中断"),
              22: ("http", "HTTP 错误"), 63: ("other", "下载文件过大，已中止")}

def _fetch_via_curl(url, timeout, max_bytes):
    """系统 curl 兜底：参数数组（无 shell 拼接）、证书校验开启、超时+大小上限、
    继承代理环境变量；系统代理（getproxies 读到的）显式传 --proxy。"""
    curl = _curl_path()
    if not curl:
        raise FetchError("other", "本机没有 curl 可兜底")
    total = max(2, int(timeout * 2.5))
    args = [curl, "-sS", "-L", "--proto", "=https,http", "--proto-redir", "=https,http",
            "--connect-timeout", str(max(3, min(8, int(timeout)))),
            "--max-time", str(total),
            "--max-filesize", str(max_bytes),
            "-A", "dfy-voice-helper/" + VERSION,
            "-H", "Cache-Control: no-cache, no-store, max-age=0",
            "-H", "Pragma: no-cache"]
    proxies = _proxy_map()
    proxy = proxies.get("https") or proxies.get("http")
    if proxy and re.match(r"^(https?|socks5h?)://", proxy):
        args += ["--proxy", proxy]
    marker = b"\n__DFY_HTTP_CODE__:"
    args += ["-w", marker.decode() + "%{http_code}", "--", url]
    try:
        r = subprocess.run(args, capture_output=True, timeout=total + 5,
                           env=dict(os.environ), **_no_window_kwargs())
    except subprocess.TimeoutExpired:
        raise FetchError("timeout", "curl 连接超时")
    out = r.stdout or b""
    code = None
    idx = out.rfind(marker)
    if idx >= 0:
        try:
            code = int(out[idx + len(marker):].strip() or 0)
        except Exception:
            code = None
        out = out[:idx]
    if r.returncode != 0:
        kind, label = _CURL_KIND.get(r.returncode, ("other", "curl 抓取失败"))
        if kind == "http" and code:
            label = f"HTTP {code}"
        err = (r.stderr or b"").decode("utf-8", "replace").strip()
        raise FetchError(kind, f"{label}（curl {r.returncode}: {err[:160]}）")
    if code and code >= 400:
        raise FetchError("http", f"HTTP {code}")
    if len(out) > max_bytes:
        raise FetchError("other", "下载文件过大，已中止")
    return out

def _fetch_bytes(url, timeout=30, max_bytes=60 * 1024 * 1024):
    if os.path.isfile(url):  # 本地路径（测试/内网共享）
        with open(url, "rb") as f:
            data = f.read(max_bytes + 1)
        if len(data) > max_bytes:
            raise UpdateError("下载文件过大，已中止")
        return data
    if not re.match(r"^(https?|file)://", url):
        raise UpdateError("更新地址不是 http(s) 网址：" + url[:80])
    req = urllib.request.Request(url, headers={
        "User-Agent": "dfy-voice-helper/" + VERSION,
        "Cache-Control": "no-cache, no-store, max-age=0",
        "Pragma": "no-cache"})
    try:
        opener = urllib.request.build_opener(
            urllib.request.ProxyHandler(_proxy_map()),
            urllib.request.HTTPSHandler(context=_ssl_context()))
        chunks, got = [], 0
        deadline = time.time() + max(timeout * 2.5, 12)  # 总时限：不再无限卡
        with opener.open(req, timeout=min(timeout, 8)) as r:
            while True:
                if time.time() > deadline:
                    raise FetchError("timeout", "下载超时（总时限）")
                chunk = r.read(16384)
                if not chunk:
                    break
                got += len(chunk)
                if got > max_bytes:
                    raise UpdateError("下载文件过大，已中止")
                chunks.append(chunk)
        return b"".join(chunks)
    except UpdateError:
        raise
    except Exception as e:
        kind, label = _classify_fetch_error(e)
        # urllib 失败（证书/代理/DNS 等 Mac 常见问题）→ 系统 curl 兜底一次
        try:
            return _fetch_via_curl(url, timeout, max_bytes)
        except FetchError as ce:
            raise FetchError(ce.kind, f"{label}；curl 兜底也失败：{ce.detail}")
        except Exception as ce:
            raise FetchError(kind, f"{label}（{str(e)[:160]}；curl 兜底异常：{str(ce)[:80]}）")

def check_update(force=False):
    """多路并行查清单（新鲜镜像+唯一清单名探测+jsDelivr 节点），取最高版本。
    单节点分支缓存停旧版时其它节点能救回来；结果只缓存60秒，force 时绕过。"""
    now = time.time()
    if not force and _update_cache["data"] is not None and now - _update_cache["at"] < 60:
        cached = _update_cache["data"]
        cur_now = current_extension_version()
        # v4.9.0 降级循环修复：缓存清单按当前版本重算，latest<=当前绝不报新版
        if cached.get("current") != cur_now or (
                cached.get("latest") and _ver_tuple(cached["latest"]) <= _ver_tuple(cur_now)):
            _update_cache.update(at=0, data=None)
        else:
            return cached
    cfg = load_update_config()
    cur = current_extension_version()
    out = {"configured": bool(cfg["manifest_url"]), "current": cur, "latest": None,
           "update_available": False, "notes": "", "error": "",
           "checked_at": datetime.now().isoformat(timespec="seconds"),
           "source": "", "attempts": 0, "ok_sources": 0}
    if cfg["manifest_url"]:
        cands = _manifest_candidates(cfg["manifest_url"], cur)
        out["attempts"] = len(cands)
        results, errors = [], []
        def _one(cand):
            man = json.loads(_fetch_bytes(_cache_bust(cand), timeout=4).decode("utf-8"))
            latest = str(man.get("version") or "")
            if not latest or not (man.get("files") or man.get("zip_url")):
                raise UpdateError("清单缺 version 或 files/zip_url")
            return cand, man, latest
        ex = ThreadPoolExecutor(max_workers=min(8, len(cands)))  # v5.2.1 降并发：24路并行在 Mac 上易触发防火墙/连接限制
        try:
            futs = {ex.submit(_one, c): c for c in cands}
            pending = set(futs)
            deadline = time.time() + 15  # 最多等15秒（含 curl 兜底），慢线路不无限拖
            grace_until = None
            while pending and time.time() < deadline:
                timeout = deadline - time.time()
                if grace_until:
                    timeout = min(timeout, max(0.05, grace_until - time.time()))
                done, pending = wait(pending, timeout=timeout,
                                     return_when=FIRST_COMPLETED)
                if not done:
                    break
                for fut in done:
                    try:
                        r = fut.result()
                        results.append(r)
                        # 已查到比当前新的版本：再等2.5秒收齐其它线路取最高，不干等满12秒
                        if _ver_tuple(r[2]) > _ver_tuple(cur) and grace_until is None:
                            grace_until = time.time() + 0.8
                    except Exception as e:
                        kind = getattr(e, "kind", None) or _classify_fetch_error(e)[0]
                        errors.append(f"{kind}: {urllib.parse.urlparse(futs[fut]).netloc}: {str(e)[:200]}")
                if grace_until and time.time() >= grace_until:
                    break
            if not results and pending:
                errors.append("timeout: 更新线路响应超时（15秒内无结果）")
        except Exception:
            if not results:
                errors.append("timeout: 更新线路响应超时（15秒内无结果）")
        finally:
            ex.shutdown(wait=False, cancel_futures=True)
        out["ok_sources"] = len(results)
        if results:
            # 最高版本优先；同版本按候选顺序（gcore update.json 最前）取
            order = {c: i for i, c in enumerate(cands)}
            cand, man, latest = max(results,
                key=lambda r: (_ver_tuple(r[2]), -order.get(r[0], 99)))
            out.update(latest=latest, notes=str(man.get("notes") or ""),
                       update_available=_ver_tuple(latest) > _ver_tuple(cur),
                       source=cand, _manifest=man, _manifest_url=cand)
            if errors:
                out["error"] = ""  # 有一路通就够，失败线路不吓用户
        elif errors:
            for line in errors:  # 完整分类错误进 helper.log，toast 只给一句人话
                print("update check line failed: " + line, flush=True)
            kinds = [e.split(":", 1)[0] for e in errors]
            dominant = max(set(kinds), key=kinds.count)
            out["error_kind"] = dominant
            _guide = {
                "cert": "证书校验失败（这台电脑 Python 证书链/代理拦截常见）。请手动覆盖新版包一次，覆盖后新版会自动修证书",
                "dns": "DNS 解析失败，请检查网络/DNS 后重试，或手动覆盖新版包",
                "proxy": "代理连接失败，请检查系统代理设置后重试，或手动覆盖新版包",
                "timeout": "连接超时，请检查网络/防火墙后重试，或手动覆盖新版包",
                "http": "更新源返回 HTTP 错误，请稍后重试",
                "connect": "连接被拒/中断，请检查防火墙/代理后重试，或手动覆盖新版包",
            }
            out["error"] = "所有更新线路都失败：" + _guide.get(
                dominant, "请检查网络后重试，或手动覆盖新版包")
    _update_cache.update(at=now, data=out)
    return out

_ALLOWED_TOP = {"extension", "helper", "README.md", "whatsapp-translate.user.js", "version.json"}

def _safe_path(n):
    n2 = str(n or "").replace("\\", "/").strip("/")
    parts = n2.split("/")
    if not n2 or n2.startswith("/") or ".." in parts or parts[0] not in _ALLOWED_TOP:
        raise UpdateError("更新清单里有不允许的路径：" + n2[:80])
    return n2

def _safe_members(zf):
    return [_safe_path(n) for n in zf.namelist() if not n.replace("\\", "/").endswith("/")]

_UPDATE_CACHE_DIR = os.path.join(BASE_DIR, ".update-cache")

def _cached_file(want):
    """断点续传缓存：上次更新已下好且 sha 对的文件直接复用，不重复下载。"""
    if not want:
        return None
    path = os.path.join(_UPDATE_CACHE_DIR, want + ".bin")
    try:
        with open(path, "rb") as f:
            data = f.read(10 * 1024 * 1024 + 1)
        if hashlib.sha256(data).hexdigest() == want:
            return data
    except Exception:
        pass
    return None

def _store_cached(want, data):
    try:
        os.makedirs(_UPDATE_CACHE_DIR, exist_ok=True)
        tmp = os.path.join(_UPDATE_CACHE_DIR, want + ".part")
        with open(tmp, "wb") as f:
            f.write(data)
        os.replace(tmp, os.path.join(_UPDATE_CACHE_DIR, want + ".bin"))
    except Exception:
        pass

def _existing_file(n, want):
    """本机已有文件 sha 已对上（如未变更文件）直接复用，少下一次。"""
    cands = [os.path.join(os.path.dirname(BASE_DIR), *n.split("/")),
             os.path.join(BASE_DIR, *n.split("/")[1:])] if "/" in n else []
    for path in cands:
        try:
            with open(path, "rb") as f:
                data = f.read(10 * 1024 * 1024 + 1)
            if hashlib.sha256(data).hexdigest() == want:
                return data
        except Exception:
            continue
    return None

def _download_one(n, url, want):
    """单文件下载 v4.9.0：全部镜像竞速+短超时(8/12/18s)+总时限+停滞检测，
    一条线卡住立刻被其它线救回，不再长时间卡进度；断点缓存保留。"""
    if not want:
        raise UpdateError("文件缺 sha256：" + n)
    data = _cached_file(want) or _existing_file(n, want)
    if data is not None:
        return n, data
    cands = _url_candidates(url)  # 全部线路：4 jsDelivr 节点+3 新鲜镜像+raw
    last_err = None
    rounds = [(cands, 8), (cands, 12), (cands, 18)]  # v4.9 短超时快换线，不卡几十秒
    for rnd, (batch, timeout) in enumerate(rounds):
        if not batch:
            continue
        if rnd:
            time.sleep(0.6 * rnd)
        ex = ThreadPoolExecutor(max_workers=min(4, len(batch)))  # v5.2.1 降并发防 Mac 连接限制
        try:
            futs = [ex.submit(_fetch_bytes, c, timeout, 10 * 1024 * 1024)
                    for c in batch]
            try:
                for fut in as_completed(futs, timeout=timeout * 2.5 + 4):
                    try:
                        data = fut.result()
                    except Exception as e:
                        last_err = e
                        continue
                    if hashlib.sha256(data).hexdigest() == want:
                        _store_cached(want, data)
                        return n, data
                    last_err = UpdateError("sha256 对不上")
            except Exception as e:  # as_completed 整体超时：进下一轮换线
                last_err = e
        finally:
            ex.shutdown(wait=False, cancel_futures=True)
    raise UpdateError("下载失败：" + n + "（已试全部线路3轮："
                      + str(last_err)[:120] + "）已下好的文件已缓存，再点更新只补这个")

def _stage_update(man, manifest_url, td):
    """把新版文件下载/解包到临时目录 td，全部校验通过才返回 (names, new_ver)。
    files 逐文件模式优先（jsDelivr 镜像托管）；无 files 时走旧 zip_url 整包模式。"""
    files = man.get("files")
    if files:
        if not isinstance(files, list) or not files:
            raise UpdateError("version.json 的 files 不是有效清单")
        total_files = len(files)
        _set_progress("downloading", 5, f"并行下载 {total_files} 个文件",
                      done=0, total=total_files, current="")
        jobs = []
        seen = set()
        for item in files:
            if not isinstance(item, dict):
                raise UpdateError("version.json 的 files 项格式不对")
            n = _safe_path(item.get("path"))
            if n in seen:
                raise UpdateError("version.json 的 files 有重复路径：" + n)
            seen.add(n)
            if not item.get("url"):
                raise UpdateError("version.json 的 files 缺 url：" + n)
            jobs.append((n, urllib.parse.urljoin(manifest_url, str(item["url"])),
                         str(item.get("sha256") or "").strip().lower()))
        def _dl(job):
            return _download_one(*job)
        names = []
        with ThreadPoolExecutor(max_workers=min(4, total_files)) as ex:
            futs = [ex.submit(_dl, j) for j in jobs]
            _t0 = time.time()
            def _heartbeat():
                while len(names) < total_files and time.time() - _t0 < 150:
                    time.sleep(1)
                    if len(names) < total_files:
                        _set_progress("downloading",
                            5 + int(87 * len(names) / max(total_files, 1)),
                            f"已下载 {len(names)}/{total_files}（{int(time.time()-_t0)}秒）",
                            done=len(names), total=total_files)
            threading.Thread(target=_heartbeat, daemon=True).start()
            for fut in as_completed(futs, timeout=150):
                n, data = fut.result()
                dst = os.path.join(td, *n.split("/"))
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                with open(dst, "wb") as f:
                    f.write(data)
                names.append(n)
                _set_progress("downloading", 5 + int(87 * len(names) / max(total_files, 1)),
                              f"已下载 {len(names)}/{total_files}：{n}",
                              done=len(names), total=total_files, current=n)
    else:
        zip_url = urllib.parse.urljoin(manifest_url, str(man["zip_url"]))
        _set_progress("downloading", 20, "下载更新包中…", done=0, total=1, current="更新包")
        data, last_err = None, None
        for _rnd in range(2):
            for cand in _url_candidates(zip_url):
                try:
                    data = _fetch_bytes(cand, timeout=25)
                    break
                except Exception as e:
                    last_err = e
            if data is not None:
                break
            time.sleep(2)
        if data is None:
            raise UpdateError("下载更新包失败：" + str(last_err)[:160])
        want_sha = str(man.get("sha256") or "").strip().lower()
        if want_sha and hashlib.sha256(data).hexdigest() != want_sha:
            raise UpdateError("更新包校验失败（sha256 对不上），未覆盖任何文件")
        try:
            zf = zipfile.ZipFile(io.BytesIO(data))
        except Exception:
            raise UpdateError("下载到的不是有效的 zip 包")
        _set_progress("verifying", 75, "校验更新包中…", done=1, total=1, current="")
        names = _safe_members(zf)
        zf.extractall(td)
    if "extension/manifest.json" not in names:
        raise UpdateError("更新清单里没有 extension/manifest.json")
    with open(os.path.join(td, "extension", "manifest.json"), encoding="utf-8") as f:
        new_ver = str(json.load(f).get("version") or "")
    return names, new_ver

def apply_update():
    """下载最新版（逐文件或 zip），备份后覆盖 extension/helper。失败抛 UpdateError。
    全程写 _update_progress，扩展轮询 /update/status 显示进度。"""
    _set_progress("checking", 1, "正在准备更新…", done=0, total=0, current="", error="")
    try:
        return _apply_update_inner()
    except Exception as e:
        _set_progress("error", update_progress().get("percent") or 0,
                      "更新失败", error=str(e)[:300])
        raise

def _apply_update_inner():
    with _update_lock:
        _set_progress("checking", 3, "检查更新中…", done=0, total=0, current="")
        cfg = load_update_config()
        if not cfg["manifest_url"]:
            raise UpdateError("还没配置更新网址（helper/update-source.json 的 manifest_url 为空）")
        # 刚检查过就直接用缓存清单下载，不再重复多线路检查（卡90%主因之一）
        cached = _update_cache.get("data")
        if cached and cached.get("update_available") and time.time() - _update_cache.get("at", 0) < 600:
            info = cached
        else:
            info = check_update(force=True)
        if info["error"]:
            raise UpdateError("查更新失败：" + info["error"])
        if info.get("latest") and _ver_tuple(info["latest"]) <= _ver_tuple(info["current"]):
            _update_cache.update(at=0, data=None)  # 清旧清单，防降级循环
            info = dict(info, update_available=False)
        if not info["update_available"]:
            result = {"ok": True, "updated": False, "current": info["current"],
                      "latest": info["latest"], "message": "已经是最新版"}
            _set_progress("done", 100, "已经是最新版", result=result)
            return result
        _set_progress("checking", 4, f"发现新版 v{info['latest']}，准备下载…")
        man = info["_manifest"]
        ext_dir = find_extension_dir(cfg)
        if not ext_dir or not os.path.isfile(os.path.join(ext_dir, "manifest.json")):
            raise UpdateError("找不到 extension 文件夹（可在 update-source.json 里填 extension_dir）")
        parent = os.path.dirname(ext_dir)
        with tempfile.TemporaryDirectory() as td:
            names, new_ver = _stage_update(man, info.get("_manifest_url") or cfg["manifest_url"], td)
            if _ver_tuple(new_ver) <= _ver_tuple(info["current"]):
                raise UpdateError(f"更新包版本 {new_ver} 不比当前 {info['current']} 新，未覆盖")
            _set_progress("installing", 93, "下载完成，备份旧版中…", current="")
            # 先备份旧版，出问题能手动拷回来
            stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
            backup = os.path.join(parent, f"backup-v{info['current']}-{stamp}")
            n = 1
            while os.path.exists(backup):  # 同一秒重试更新时别撞已有备份
                n += 1
                backup = os.path.join(parent, f"backup-v{info['current']}-{stamp}-{n}")
            os.makedirs(backup)
            shutil.copytree(ext_dir, os.path.join(backup, "extension"),
                            ignore=shutil.ignore_patterns("__pycache__", "helper.log", "helper.pid"))
            if os.path.isdir(BASE_DIR):
                shutil.copytree(BASE_DIR, os.path.join(backup, "helper"),
                                ignore=shutil.ignore_patterns("__pycache__", "helper.log", "helper.pid"))
            helper_updated = False
            _set_progress("installing", 95, f"安装中 0/{len(names)} 个文件…",
                          done=0, total=len(names), current="")
            for _i, n in enumerate(names):
                src = os.path.join(td, *n.split("/"))
                if n.startswith("extension/"):
                    dst = os.path.join(ext_dir, *n.split("/")[1:])
                elif n.startswith("helper/"):
                    dst = os.path.join(BASE_DIR, *n.split("/")[1:])
                    # 用户自己的更新网址配置不能被新包的模板冲掉
                    if os.path.basename(dst) == "update-source.json" and os.path.isfile(dst):
                        continue
                    try:
                        if open(src, "rb").read() != open(dst, "rb").read():
                            helper_updated = True
                    except Exception:
                        helper_updated = True
                else:
                    dst = os.path.join(parent, n)
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                shutil.copy2(src, dst)
                _set_progress("installing", 95 + int(4 * (_i + 1) / max(len(names), 1)),
                              f"安装中 {_i + 1}/{len(names)}：{n}",
                              done=_i + 1, total=len(names), current=n)
        _update_cache.update(at=0, data=None)
        # 已装记录原子写+回读校验：写丢了下次查更新又会提示同一版（循环）
        try:
            _iv = _installed_version_file()
            with open(_iv + ".tmp", "w", encoding="utf-8") as f:
                f.write(str(new_ver))
            os.replace(_iv + ".tmp", _iv)
        except Exception:
            pass
        _disk_ver = current_extension_version(ext_dir)
        if _ver_tuple(_disk_ver) < _ver_tuple(new_ver):
            raise UpdateError(f"更新后磁盘版本仍是 {_disk_ver}，未真正覆盖到 {new_ver}")
        print(f"updated {info['current']} -> {new_ver}, backup: {backup}", flush=True)
        result = {"ok": True, "updated": True, "from": info["current"], "to": new_ver,
                  "backup": backup, "helper_updated": helper_updated,
                  "helper_restarting": False,
                  "message": f"已更新到 v{new_ver}"}
        if helper_updated:
            result["helper_restarting"] = _schedule_helper_restart()
        _set_progress("done", 100, f"已更新到 v{new_ver}", current="", result=result)
        return result

def _schedule_helper_restart():
    """更新覆盖了 helper 文件后自动重启自己到新版（仅服务器模式）。
    先起一个独立 watcher 等旧进程退出/端口释放，再拉起新版后台助手。"""
    if _server is None:
        return False
    helper_path = os.path.join(BASE_DIR, "voice-helper.py")
    exe = sys.executable or "python"
    if os.name == "nt" and exe.lower().endswith("python.exe"):
        cand = exe[:-len("python.exe")] + "pythonw.exe"
        if os.path.isfile(cand):
            exe = cand
    watcher = (
        "import time,urllib.request,subprocess,sys,os\n"
        "for _ in range(40):\n"
        "    try:\n"
        "        urllib.request.urlopen('http://127.0.0.1:8765/health',timeout=1).read()\n"
        "    except Exception:\n"
        "        break\n"
        "    time.sleep(0.5)\n"
        "time.sleep(0.5)\n"
        "kw={}\n"
        "if os.name=='nt': kw['creationflags']=0x08000208\n"
        "else: kw['start_new_session']=True\n"
        "subprocess.Popen([sys.argv[1],sys.argv[2],'--background'],cwd=sys.argv[3],"
        "stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,**kw)\n"
    )
    def _go():
        time.sleep(1.0)  # 先让更新响应发回扩展
        try:
            kw = {}
            if os.name == "nt":
                kw["creationflags"] = 0x08000208  # CREATE_NO_WINDOW|DETACHED_PROCESS|CREATE_NEW_PROCESS_GROUP
            else:
                kw["start_new_session"] = True
            subprocess.Popen([exe, "-c", watcher, exe, helper_path, BASE_DIR],
                             cwd=BASE_DIR, stdin=subprocess.DEVNULL,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **kw)
            print("helper updated: auto-restart scheduled", flush=True)
        except Exception as e:
            print(f"helper auto-restart failed: {e}", flush=True)
            return
        _shutdown_server()
    threading.Thread(target=_go, daemon=True).start()
    return True

def _public_update(info):
    return {k: v for k, v in info.items() if not k.startswith("_")}


_server = None
def _shutdown_server():
    time.sleep(0.3)
    try: os.remove(PID_PATH)
    except Exception: pass
    try:
        if _server: _server.shutdown()
    except Exception:
        pass
    os._exit(0)

class _Server(ThreadingHTTPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        # 浏览器刷新/断开连接会抛 ConnectionAborted/Reset，正常现象，别刷屏日志
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)):
            return
        super().handle_error(request, client_address)

class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Max-Age", "86400")
        # Chrome 私有网络访问：https 页面调 127.0.0.1 需此头，否则预检被拦
        self.send_header("Access-Control-Allow-Private-Network", "true")
    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8"); self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/update/status":
            self._json(200, {"ok": True, "service": "dfy-voice-helper",
                             "version": VERSION, "progress": update_progress()})
            return
        if path in ("/version", "/update/check"):
            force = "force=1" in self.path
            try:
                info = check_update(force=force)
            except Exception as e:
                # v5.2.2：查更新内部异常也必须回带 update 字段的 JSON，
                # 断连接/空响应会被扩展误诊成「助手版本太旧」。
                print("update check error: " + str(e)[:200], flush=True)
                info = {"configured": True, "current": current_extension_version(),
                        "latest": None, "update_available": False, "notes": "",
                        "error": "查更新异常：" + str(e)[:160],
                        "checked_at": datetime.now().isoformat(timespec="seconds"),
                        "source": "", "attempts": 0, "ok_sources": 0}
            self._json(200, {"ok": True, "service": "dfy-voice-helper", "version": VERSION,
                             "update_api": 1,
                             "extension_version": current_extension_version(),
                             "update": _public_update(info)})
            return
        if path == "/health":
            body = json.dumps({"ok": True, "service": "dfy-voice-helper", "version": VERSION,
                               "update_api": 1,
                               "model": MODEL_NAME, "model_ready": _model_ready,
                               "model_error": _model_error, "cached": len(_cache),
                               "pid": os.getpid(), "started_at": _STARTED_AT}).encode()
            self.send_response(200); self._cors()
            self.send_header("Content-Type", "application/json"); self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404); self._cors(); self.end_headers()
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def do_POST(self):
        path = self.path.split("?")[0]
        if path == "/update/apply":
            # 只接受扩展/WhatsApp 页面/本地脚本触发，挡掉其它网站借浏览器乱调
            origin = self.headers.get("Origin") or ""
            if origin and not (origin.startswith("chrome-extension://")
                               or origin == "https://web.whatsapp.com"):
                self._json(403, {"ok": False, "error": "来源不允许"}); return
            self.rfile.read(int(self.headers.get("Content-Length", 0) or 0))
            _set_progress("checking", 1, "收到更新请求，正在准备…", done=0, total=0, current="", error="")
            try:
                self._json(200, apply_update())
            except UpdateError as e:
                self._json(400, {"ok": False, "error": str(e)})
            except Exception as e:
                self._json(500, {"ok": False, "error": "更新失败：" + str(e)[:200]})
            return
        if path == "/shutdown":
            origin = self.headers.get("Origin") or ""
            if origin and not (origin.startswith("chrome-extension://")
                               or origin == "https://web.whatsapp.com"):
                self._json(403, {"ok": False, "error": "来源不允许"}); return
            self.rfile.read(int(self.headers.get("Content-Length", 0) or 0))
            self._json(200, {"ok": True, "message": "语音助手正在停止"})
            print("shutdown requested, bye", flush=True)
            threading.Thread(target=_shutdown_server, daemon=True).start()
            return
        if path != "/transcribe":
            self.send_response(404); self._cors(); self.end_headers(); return
        data = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        hint = (qs.get("lang") or [self.headers.get("X-DFY-Language") or ""])[0].strip().lower()
        if hint == "zh-cn":
            hint = "zh"
        key = hashlib.sha256(data).hexdigest() + ":" + (hint or "auto") + ":" + VERSION + ":" + MODEL_NAME
        with _cache_lock:
            hit = _cache.get(key)
            if hit: _cache.move_to_end(key)
        if hit:
            body = json.dumps({**hit, "cached": True, "ms": 0}).encode()
            self.send_response(200); self._cors()
            self.send_header("Content-Type", "application/json"); self.end_headers()
            self.wfile.write(body); return
        t0 = time.time()
        try:
            result, decode_ms, transcribe_ms = transcribe_audio(data, hint)
            if not result["text"]:
                raise ValueError("empty transcript")
            with _cache_lock:
                _cache[key] = result
                while len(_cache) > _CACHE_MAX: _cache.popitem(last=False)
            ms = int((time.time() - t0) * 1000)
            print(f"transcribe {len(data)//1024}KB hint={hint or 'auto'} "
                  f"decode={decode_ms}ms whisper={transcribe_ms}ms total={ms}ms", flush=True)
            body = json.dumps({**result, "cached": False, "ms": ms,
                               "decode_ms": decode_ms,
                               "transcribe_ms": transcribe_ms}).encode()
            self.send_response(200); self._cors()
            self.send_header("Content-Type", "application/json"); self.end_headers()
            self.wfile.write(body)
        except Exception as e:
            self.send_response(500); self._cors()
            self.send_header("Content-Type", "application/json"); self.end_headers()
            self.wfile.write(json.dumps({"error": str(e)}).encode())
    def log_message(self, *a):
        pass

def _cli_update(check_only=False):
    info = check_update(force=True)
    if not info["configured"]:
        print("还没配置更新网址：请在 helper/update-source.json 里填 manifest_url（固定网址的 version.json）。")
        return 2
    if info["error"]:
        print("查更新失败：" + info["error"]); return 1
    print(f"当前版本 v{info['current']}，最新版本 v{info['latest']}")
    if info.get("notes"):
        print("更新说明：" + info["notes"])
    if not info["update_available"]:
        print("已经是最新版，不用更新。"); return 0
    if check_only:
        print("有新版。双击「更新扩展.bat」或在 WhatsApp 工具栏点「更新」即可。"); return 0
    try:
        r = apply_update()
    except UpdateError as e:
        print("更新失败：" + str(e)); return 1
    print(r.get("message", "更新完成") + f"（旧版备份在 {r.get('backup','')}）")
    print("下一步：双击「停止语音助手.bat」再双击「启动语音助手.vbs」重启助手"
          "（后台运行，不用留黑窗口）；Chrome 扩展页点一次刷新，或刷新 WhatsApp 页面。")
    return 0

if __name__ == "__main__":
    if "--check-update" in sys.argv:
        sys.exit(_cli_update(check_only=True))
    if "--update" in sys.argv:
        sys.exit(_cli_update())
    if "--status" in sys.argv:
        sys.exit(_cli_status(quiet="--quiet" in sys.argv))
    if "--stop" in sys.argv:
        sys.exit(_cli_stop())
    # pythonw 没有控制台（sys.stdout 为 None）或显式 --background：日志写文件
    if "--background" in sys.argv or sys.stdout is None:
        _setup_log()
    # 单实例：已经在跑就直接退出，不抢端口、不重复加载模型
    h = _health()
    if h:
        print(f"voice helper already running (v{h.get('version')}, pid {h.get('pid')}), exit", flush=True)
        sys.exit(0)
    print(f"voice helper v{VERSION} on http://127.0.0.1:8765 (background, log: helper.log)", flush=True)
    print(f"preloading model {MODEL_NAME} (first run downloads it)...", flush=True)
    _install_autostart()
    threading.Thread(target=_preload, daemon=True).start()
    try:
        _server = _Server(("127.0.0.1", 8765), H)  # 多线程：转写/下模型时 /health 不被堵
    except OSError as e:
        h = _health()
        if h:
            print("port taken by running helper, exit", flush=True); sys.exit(0)
        print(f"cannot bind 127.0.0.1:8765: {e}", flush=True); sys.exit(1)
    try:
        with open(PID_PATH, "w", encoding="utf-8") as f:
            f.write(str(os.getpid()))
    except Exception:
        pass
    _server.serve_forever()
