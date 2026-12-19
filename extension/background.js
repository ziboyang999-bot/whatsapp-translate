// WhatsApp 翻译助手 background service worker v4.3.2
// 语音助手请求经这里转发：https 页面直连 http://127.0.0.1 会被 Chrome
// 私有网络访问(PNA)/CORS 拦下；扩展 SW + host_permissions 可直连本机助手。
const HELPER = 'http://127.0.0.1:8765';

function classify(e) {
  const m = String((e && e.message) || e || '');
  if (/abort|timeout/i.test(m)) return '助手响应超时';
  if (/failed to fetch|networkerror|load failed/i.test(m)) {
    return '连不上 127.0.0.1:8765（助手未响应或被浏览器拦）';
  }
  return m.slice(0, 120) || '未知错误';
}

async function helperFetch(path, opts, timeoutMs) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(HELPER + path, { cache: 'no-store', ...opts, signal: ctl.signal });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, error: (data && data.error) || ('助手返回 HTTP ' + r.status) };
    return { ok: true, status: r.status, data };
  } catch (e) {
    console.warn('[dfy-bg] helper fetch failed:', path, e);
    return { ok: false, status: 0, error: classify(e) };
  } finally {
    clearTimeout(t);
  }
}

const MSG_ROUTES = {
  'dfy-helper-health': ['/health', 'GET', 3000],
  'dfy-update-check': ['/update/check', 'GET', 15000],
  'dfy-update-apply': ['/update/apply', 'POST', 180000],
  'dfy-update-status': ['/update/status', 'GET', 5000],
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return;
  if (msg.type === 'dfy-reload') {
    // 自动更新覆盖完文件后重载扩展，让新版 content/background 生效
    sendResponse({ ok: true });
    setTimeout(() => { try { chrome.runtime.reload(); } catch (e) { /* ignore */ } }, 150);
    return;
  }
  if (msg.type !== 'dfy-helper-transcribe' && !MSG_ROUTES[msg.type]) return;
  (async () => {
    if (MSG_ROUTES[msg.type]) {
      let [path, method, timeout] = MSG_ROUTES[msg.type];
      if (msg.force && path === '/update/check') path += '?force=1&t=' + Date.now();
      sendResponse(await helperFetch(path, { method }, timeout));
      return;
    }
    let body;
    try {
      const bin = atob(msg.audioBase64 || '');
      body = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) body[i] = bin.charCodeAt(i);
    } catch (e) {
      sendResponse({ ok: false, status: 0, error: '音频数据解码失败' });
      return;
    }
    sendResponse(await helperFetch('/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': msg.contentType || 'audio/ogg' },
      body,
    }, 180000));
  })();
  return true; // 异步 sendResponse
});
