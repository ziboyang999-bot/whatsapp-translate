#!/usr/bin/env python3
"""发布新版时用：生成 version.json（逐文件清单）并打包 zip。

托管在 GitHub 公开仓库 ziboyang999-bot/whatsapp-translate，经 jsDelivr 镜像分发
（raw.githubusercontent 在国内 SSL 超时）：version.json 的 files 列出每文件的 jsDelivr URL + sha256，
助手逐个下载校验后覆盖（zip 二进制不用推 GitHub）。
发布顺序：改代码升版本 -> 跑本脚本 -> 先推 extension/helper 文件 -> 最后推 version.json。
"""
import hashlib, json, os, urllib.parse, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
# 文件 URL 钉 commit（DFY_RELEASE_COMMIT=推完 extension/helper 后的 commit）：
# jsDelivr @main 分支缓存最长12小时，钉 commit 才能保证下到清单对应的确切内容。
_REF = os.environ.get("DFY_RELEASE_COMMIT") or "main"
RAW = f"https://cdn.jsdelivr.net/gh/ziboyang999-bot/whatsapp-translate@{_REF}/"
ZIP = os.path.join(HERE, "whatsapp-translate-extension.zip")

with open(os.path.join(HERE, "extension", "manifest.json"), encoding="utf-8") as f:
    version = json.load(f)["version"]
notes = ""
try:
    with open(os.path.join(HERE, "version.json"), encoding="utf-8") as f:
        notes = json.load(f).get("notes", "")
except Exception:
    pass

paths = []
for top in ("extension", "helper"):
    for name in sorted(os.listdir(os.path.join(HERE, top))):
        # *.bat.txt/*.vbs.txt 是给 jsDelivr 的镜像副本（jsDelivr 拦脚本扩展名），不进清单/zip
        if name.endswith((".bat.txt", ".vbs.txt")):
            continue
        if os.path.isfile(os.path.join(HERE, top, name)):
            paths.append(f"{top}/{name}")
# 生成 .bat.txt 镜像副本随发布一起推 GitHub（内容与 .bat 完全一致）
for rel in paths:
    if rel.endswith((".bat", ".vbs")):
        src = os.path.join(HERE, *rel.split("/"))
        with open(src, "rb") as f:
            data = f.read()
        with open(src + ".txt", "wb") as f:
            f.write(data)
files = []
for rel in paths:
    with open(os.path.join(HERE, *rel.split("/")), "rb") as f:
        data = f.read()
    url_rel = rel + ".txt" if rel.endswith((".bat", ".vbs")) else rel  # jsDelivr 拦脚本扩展名
    files.append({"path": rel, "url": RAW + urllib.parse.quote(url_rel),
                  "sha256": hashlib.sha256(data).hexdigest()})
out = {"version": version, "notes": notes, "files": files}
_uniq = "update-" + version.replace(".", "") + ".json"  # 唯一清单名：新文件名无 CDN 旧缓存
for _name in ("version.json", "update.json", _uniq):
    with open(os.path.join(HERE, _name), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")

with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED) as zf:
    for rel in paths + ["README.md", "whatsapp-translate.user.js", "version.json", "update.json", _uniq]:
        zf.write(os.path.join(HERE, *rel.split("/")), rel)
print(f"version.json 已生成（v{version}，{len(files)} 个文件）+ zip 已打包")
print("发布：先推 extension/helper（含 .bat.txt）-> 用该 commit 跑 DFY_RELEASE_COMMIT=<commit> python3 make_release.py -> 推 version.json+update.json+update-<数字>.json -> 建 release-<数字> 分支 -> 校验 sha。")
