// WhatsApp 翻译助手 background service worker v5.2.2
// 语音助手请求经这里转发：https 页面直连 http://127.0.0.1 会被 Chrome
// 私有网络访问(PNA)/CORS 拦下；扩展 SW + host_permissions 可直连本机助手。
// v4.5.0 免刷新更新：更新覆盖文件后 content 请求 dfy-reload，这里先记下
// 待重注入标记再 chrome.runtime.reload()；新版 SW 启动后查到标记，自动把
// 新版 page-hook(MAIN)+content 重注入所有已打开的 WhatsApp 标签页，
// 旧版 content 先 teardown，工具栏原地换新，用户不用刷新 WhatsApp。
const HELPER = 'http://127.0.0.1:8765';
const WA_URL = 'https://web.whatsapp.com/*';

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
    const data = await r.json().catch(() => null);
    if (!r.ok) return { ok: false, status: r.status, error: (data && data.error) || ('助手返回 HTTP ' + r.status) };
    // v5.2.2：200 但不是 JSON（响应被掐/串话）不能当成功空数据回前端，
    // 否则前端会误诊「助手版本太旧」。
    if (!data || typeof data !== 'object') {
      return { ok: false, status: r.status, error: '助手返回内容异常，请重启语音助手后再试' };
    }
    return { ok: true, status: r.status, data };
  } catch (e) {
    console.warn('[dfy-bg] helper fetch failed:', path, e);
    return { ok: false, status: 0, error: classify(e) };
  } finally {
    clearTimeout(t);
  }
}

// 注入前在隔离世界清旧版：有 teardown 就调它；没有（4.4 及更早）兜底删节点+清守卫，
// 否则旧守卫会让新版 content 直接 return，工具栏还是旧的。
function dfyCleanupOldInTab() {
  // 先换代际令牌：孤儿旧 content 下次扫描发现代际已换会自 teardown，
  // 不再重建旧工具栏/重绘「更新 v旧版」（更新提示循环根因，v5.0.1）
  try { document.documentElement.dataset.dfyGen = 'reloading-' + Date.now(); } catch (e) {}
  try {
    if (typeof window.__dfyWaTranslateCleanup === 'function') window.__dfyWaTranslateCleanup();
  } catch (e) { /* ignore */ }
  ['dfy-toolbar', 'dfy-phrases', 'dfy-pi', 'dfy-customers', 'dfy-toast', 'dfy-style', 'dfy-glass-svg']
    .forEach((id) => { const n = document.getElementById(id); if (n) n.remove(); });
  try { document.documentElement.classList.remove('dfy-refract'); } catch (e) { /* ignore */ }
  try { delete window.__dfyWaTranslateVersion; } catch (e) { /* ignore */ }
  try { delete window.__dfyWaTranslateV31; } catch (e) { /* ignore */ }
  return true;
}

async function reinjectWhatsAppTabs(reason) {
  if (!chrome.scripting || !chrome.tabs) return { ok: false, error: 'no scripting/tabs' };
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: WA_URL }); } catch (e) {
    console.warn('[dfy-bg] tabs.query failed:', e);
    return { ok: false, error: classify(e) };
  }
  let done = 0;
  for (const tab of tabs) {
    if (!tab || tab.id == null) continue;
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: dfyCleanupOldInTab });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id }, world: 'MAIN', files: ['page-hook.js'],
      }).catch((e) => console.warn('[dfy-bg] page-hook reinject failed:', tab.id, e));
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      done++;
    } catch (e) {
      console.warn('[dfy-bg] reinject failed:', reason, tab.id, e);
    }
  }
  console.log('[dfy-bg] reinjected into', done, '/', tabs.length, 'WhatsApp tabs (', reason, ')');
  return { ok: true, tabs: tabs.length, done };
}

// SW 每次启动都查待重注入标记：更新重载后新版 SW 一起来就把新版塞回已打开的页面。
(async () => {
  try {
    const got = await chrome.storage.local.get('dfyPendingReinject');
    const pending = got && got.dfyPendingReinject;
    if (pending) {
      await chrome.storage.local.remove('dfyPendingReinject');
      await reinjectWhatsAppTabs('pending-reinject v' + (pending.version || ''));
    }
  } catch (e) { console.warn('[dfy-bg] pending reinject check failed:', e); }
})();

// 手动在扩展页点刷新/装新版时同样原地换新，不用刷新 WhatsApp。
chrome.runtime.onInstalled.addListener((details) => {
  if (details && (details.reason === 'update' || details.reason === 'install')) {
    setTimeout(() => { reinjectWhatsAppTabs('onInstalled:' + details.reason); }, 300);
  }
});

const MSG_ROUTES = {
  'dfy-helper-health': ['/health', 'GET', 3000],
  'dfy-update-check': ['/update/check', 'GET', 40000], // v5.2.2：助手多线路检查最长15秒+curl兜底，原15秒同限竞态会掐断响应
  'dfy-update-apply': ['/update/apply', 'POST', 180000],
  'dfy-update-status': ['/update/status', 'GET', 5000],
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return;
  if (msg.type === 'dfy-reload') {
    // 先记待重注入标记（新版 SW 启动后据此重注入已打开的 WhatsApp），再重载扩展
    (async () => {
      try {
        await chrome.storage.local.set({
          dfyPendingReinject: { version: String(msg.version || ''), at: Date.now() },
          dfyInstalledVersion: String(msg.version || ''),
        });
      } catch (e) { /* 标记失败也照常重载，onInstalled 兜底 */ }
      sendResponse({ ok: true });
      setTimeout(() => { try { chrome.runtime.reload(); } catch (e) { /* ignore */ } }, 150);
    })();
    return true;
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
    const lang = String(msg.language || '').replace(/[^a-z-]/gi, '');
    sendResponse(await helperFetch('/transcribe' + (lang ? '?lang=' + encodeURIComponent(lang) : ''), {
      method: 'POST',
      headers: { 'Content-Type': msg.contentType || 'audio/ogg' },
      body,
    }, 120000));
  })();
  return true; // 异步 sendResponse
});
