// WhatsApp 翻译助手页面世界钩子（MAIN world, document_start）v4.9.1
// WhatsApp 语音解密后常只存在于页面 JS 的 Audio/blob 里，内容脚本隔离世界抓不到；
// 这里 hook createObjectURL/play/Audio 留住音频，内容脚本经 postMessage 取走。
// v4.9.1：armSilent 静默窗口——翻译抓取时播放瞬间静音、抓完恢复，不出声。
// 由 content.js 中同名函数生成，保持同步请改 content.js 后重新生成。
function dfyPageHookMain() {
  if (window.__dfyPageHookInstalled) return;
  window.__dfyPageHookInstalled = true;
  var captures = []; // {id, src, blob, type, time, duration, size}
  var seq = 0;
  // v4.9.1 静默翻译：内容脚本抓取前 armSilent，窗口内任何 play() 在出声前
  // 同步静音（muted+volume=0），抓完 pauseAll 暂停并恢复原音量——翻译不出声，
  // 用户之后手动播放不受影响。
  var silentUntil = 0, silentEls = [];
  function silence(el) {
    if (!el || Date.now() > silentUntil) return;
    try {
      if (!el.__dfySilent) {
        el.__dfySilent = true;
        el.__dfyPrevMuted = el.muted; el.__dfyPrevVol = el.volume;
        silentEls.push(el);
      }
      el.muted = true; el.volume = 0;
    } catch (e) { /* ignore */ }
  }
  function unsilenceAll() {
    silentEls.forEach(function (el) {
      try {
        el.muted = !!el.__dfyPrevMuted;
        el.volume = (typeof el.__dfyPrevVol === 'number' && el.__dfyPrevVol > 0) ? el.__dfyPrevVol : 1;
        el.__dfySilent = false;
      } catch (e) { /* ignore */ }
    });
    silentEls = [];
  }
  function meta(c) {
    return { id: c.id, src: c.src || '', type: c.type || '', time: c.time,
             lastPlay: c.lastPlay || 0,
             duration: c.duration || 0, size: c.size || 0 };
  }
  function addCapture(part) {
    // 同一 src/blob 去重。v3.3.1：绝不刷新创建时间——旧捕获被 play/loadedmetadata
    // 碰一下就变“最新”，正是多条语音串成同一条转写的根源；播放时刻单独记 lastPlay。
    for (var i = 0; i < captures.length; i++) {
      var c = captures[i];
      if ((part.src && c.src === part.src) || (part.blob && c.blob === part.blob)) {
        if (part.duration) c.duration = part.duration;
        if (part.blob && !c.blob) { c.blob = part.blob; c.size = part.blob.size; c.type = part.blob.type || c.type; }
        if (part.play) c.lastPlay = Date.now();
        return c;
      }
    }
    var cap = { id: ++seq, src: part.src || '', blob: part.blob || null,
                type: part.type || (part.blob && part.blob.type) || '',
                time: Date.now(), lastPlay: part.play ? Date.now() : 0, duration: part.duration || 0,
                size: part.size || (part.blob ? part.blob.size : 0) };
    captures.push(cap);
    if (captures.length > 12) captures.splice(0, captures.length - 12);
    try { window.postMessage({ __dfy: 'captured', meta: meta(cap) }, location.origin); } catch (e) { /* ignore */ }
    return cap;
  }
  // 1) 解密后建 blob URL 的那一刻直接留住 Blob 本体（最可靠）
  try {
    var origCreate = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (obj) {
      var url = origCreate(obj);
      try {
        if (obj instanceof Blob && (!obj.type || /^audio\//.test(obj.type)) && obj.size > 1024) {
          addCapture({ src: url, blob: obj });
        }
      } catch (e) { /* ignore */ }
      return url;
    };
  } catch (e) { /* ignore */ }
  // 2) 任何 media 元素 play() 时记录 src（包括不在 DOM 里的 detached Audio）
  function watchMedia(el) {
    if (!el || el.__dfyWatched) return;
    try { el.__dfyWatched = true; } catch (e) { return; }
    var record = function (isPlay) {
      var src = el.currentSrc || el.src || '';
      if (src) addCapture({ src: src, play: !!isPlay, duration: isFinite(el.duration) ? el.duration : 0 });
    };
    el.addEventListener('loadedmetadata', function () { record(false); });
    el.addEventListener('play', function () { silence(el); record(true); });
    record();
  }
  try {
    var origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { silence(this); watchMedia(this); return origPlay.apply(this, arguments); };
  } catch (e) { /* ignore */ }
  try {
    var OrigAudio = window.Audio;
    var AudioProxy = function (src) {
      var el = src ? new OrigAudio(src) : new OrigAudio();
      watchMedia(el);
      return el;
    };
    AudioProxy.prototype = OrigAudio.prototype;
    window.Audio = AudioProxy;
  } catch (e) { /* ignore */ }
  // 3) DOM 里出现的 <audio> 也盯住
  try {
    var mo = new MutationObserver(function () {
      document.querySelectorAll('audio').forEach(watchMedia);
    });
    var startMo = function () { if (document.documentElement) mo.observe(document.documentElement, { childList: true, subtree: true }); };
    if (document.documentElement) startMo(); else document.addEventListener('DOMContentLoaded', startMo);
  } catch (e) { /* ignore */ }
  function blobToB64(blob) {
    return blob.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf), bin = '', CH = 0x8000;
      for (var i = 0; i < bytes.length; i += CH) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
      }
      return btoa(bin);
    });
  }
  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || ev.data.__dfy !== 'req') return;
    var reply = function (payload) {
      payload.__dfy = 'res'; payload.id = ev.data.id;
      window.postMessage(payload, location.origin);
    };
    if (ev.data.cmd === 'list') { reply({ ok: true, captures: captures.map(meta) }); return; }
    if (ev.data.cmd === 'armSilent') {
      silentUntil = Date.now() + (ev.data.ms || 9000);
      document.querySelectorAll('audio').forEach(silence);
      setTimeout(function () { if (Date.now() > silentUntil) unsilenceAll(); }, (ev.data.ms || 9000) + 300);
      reply({ ok: true }); return;
    }
    if (ev.data.cmd === 'pauseAll') {
      silentUntil = 0;
      document.querySelectorAll('audio').forEach(function (a) { try { a.pause(); } catch (e) { /* ignore */ } });
      silentEls.forEach(function (a) { try { a.pause(); } catch (e) { /* ignore */ } });
      unsilenceAll();
      reply({ ok: true }); return;
    }
    if (ev.data.cmd === 'get') {
      var cap = null;
      for (var i = 0; i < captures.length; i++) if (captures[i].id === ev.data.captureId) cap = captures[i];
      if (!cap) { reply({ ok: false, error: 'capture gone' }); return; }
      var getBlob = cap.blob ? Promise.resolve(cap.blob)
        : fetch(cap.src).then(function (r) { if (!r.ok) throw new Error('fetch ' + r.status); return r.blob(); });
      getBlob.then(function (blob) {
        if (blob.size > 25 * 1024 * 1024) throw new Error('too large');
        return blobToB64(blob).then(function (b64) {
          reply({ ok: true, b64: b64, type: blob.type || cap.type || 'audio/ogg', size: blob.size });
        });
      }).catch(function (e) { reply({ ok: false, error: String(e && e.message || e) }); });
    }
  });
}
(function(){ dfyPageHookMain(); })();
