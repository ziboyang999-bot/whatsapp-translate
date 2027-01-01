import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

// ---- content.js 翻译块：大模型优先 / 失败回退 / 缓存分档 ----
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const start = content.indexOf('  // ---------- v5.3.0 自然商务翻译 ----------');
const end = content.indexOf('  // ---------- 消息行定位（多重兜底） ----------');
assert(start > 0 && end > start, 'translation block not found');
const block = content.slice(start, end);

const normalizeZh = (t) => (t || '').split('\n').map((l) => l.trim()).join('\n')
  .replace(/\n{2,}/g, '\n').trim();
const guessLang = (t) => (/[\u0400-\u04ff]/.test(t) ? 'ru' : 'en');
const hashOf = (t) => t.length + ':' + t;
const cache = new Map();
const pending = new Map();
const failInfo = new Map();
const persistCache = () => {};
const strongHashOf = (t) => 's' + t.length + ':' + t; // v5.6.6 强哈希桩
const dfyWaitCache = async () => {};
let dfyUserGlossary = []; const dfyGlossaryHash = () => ''; // v5.6.6 长久缓存已读回桩
let googleCalls = 0;
async function fetchText() {
  googleCalls++;
  return JSON.stringify([[['GOOGLE-FALLBACK 200 дверей', 'x']]]);
}
let groqBehavior = async () => ({ ok: true, text: 'LLM: нужно 200 дверей, замок турецкий' });
let groqCalls = 0;
globalThis.chrome = {
  storage: {
    local: { get: (k, cb) => cb({ dfyGroqKeyV1: 'test-key-not-real' }) }, // 数组/字符串都回 Groq Key
    onChanged: { addListener: () => {} },
  },
  runtime: {
    sendMessage: async (msg) => { groqCalls++; return groqBehavior(msg); },
  },
};
globalThis.document = { querySelectorAll: () => [] };

// eslint-disable-next-line no-eval
eval(block + '\nglobalThis.__dfyTest = { translateNatural, translate, dfySetGroqEnabled, cachedZh, dfyKickUpgrades, dfyUpgradeState, dfyLlmStarts };');
const { translateNatural, translate, dfySetGroqEnabled, cachedZh, dfyKickUpgrades, dfyUpgradeState, dfyLlmStarts } = globalThis.__dfyTest;
await new Promise((r) => setTimeout(r, 10)); // 等 storage.get 回调开启大模型

const SRC = 'Нам надо 200 штук, замок турецкий';
// 1) 大模型成功：用 LLM 译文，不走 Google
let r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, true); assert.match(r.text, /LLM/); assert.equal(googleCalls, 0);
console.log('PASS llm success');
// 2) 限流 429：回退 Google，不空白
groqBehavior = async () => ({ ok: false, status: 429, error: 'groq http 429' });
r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, false); assert.match(r.text, /GOOGLE-FALLBACK/);
console.log('PASS 429 fallback');
// 3) 错 Key 401：回退
groqBehavior = async () => ({ ok: false, status: 401, error: 'groq http 401' });
r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, false); assert.match(r.text, /GOOGLE-FALLBACK/);
console.log('PASS wrong-key fallback');
// 4) 大模型把数字译丢：校验不过，回退
groqBehavior = async () => ({ ok: true, text: '需要很多门，锁是土耳其的' });
r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, false); assert.match(r.text, /GOOGLE-FALLBACK/);
console.log('PASS critical-loss fallback');
// 5) 大模型挂起超时：5 秒竞速后回退（后台双家总预算约4.6秒）
groqBehavior = () => new Promise(() => {});
const t0 = Date.now();
r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, false); assert.ok(Date.now() - t0 < 6500, 'timeout fallback too slow');
console.log('PASS timeout fallback', Date.now() - t0, 'ms');
// 6) 缓存锁定：LLM 成功存档，第二次命中零请求
cache.clear(); groqCalls = 0; googleCalls = 0;
groqBehavior = async () => ({ ok: true, text: 'LLM: нужно 200 дверей, замок турецкий' });
assert.match(await translate(SRC, 'auto', 'zh-CN'), /LLM/);
assert.match(await translate(SRC, 'auto', 'zh-CN'), /LLM/);
assert.equal(groqCalls, 1); assert.equal(googleCalls, 0);
assert.match(cachedZh(SRC), /LLM/);
console.log('PASS llm cache hit');
// 7) 没填 Key：不发大模型，只走免费链路
dfySetGroqEnabled(false, false);
cache.clear(); groqCalls = 0; googleCalls = 0;
assert.match(await translate(SRC, 'auto', 'zh-CN'), /GOOGLE-FALLBACK/);
assert.equal(groqCalls, 0); assert.ok(googleCalls > 0);
console.log('PASS no-key free chain');
// 7b) v5.6.9 免费译文未锁定：填了 Key 后自动升级替换并锁定
assert.equal(dfyUpgradeState.size, 1, 'free result scheduled for upgrade');
dfySetGroqEnabled(true, false); groqCalls = 0;
groqBehavior = async () => ({ ok: true, text: 'LLM: нужно 200 дверей, замок турецкий' });
dfyLlmStarts.length = 0; // 测试里清每分钟限流窗口
await dfyKickUpgrades();
assert.ok(groqCalls >= 1, 'upgrade called llm');
assert.match(await translate(SRC, 'auto', 'zh-CN'), /LLM/);
assert.equal(dfyUpgradeState.size, 0);
console.log('PASS free translation auto-upgraded and locked');
// 8) 预置话术仍用人工译文，不发大模型
dfySetGroqEnabled(true, false);
groqCalls = 0;
r = await translateNatural('谢谢您的信任，有任何问题随时联系我。', 'zh-CN', 'ru');
assert.match(r.text, /Спасибо за доверие/); assert.equal(groqCalls, 0);
console.log('PASS preset phrase manual');

// ---- background.js：Key 只从 storage 读、请求形状、失败不抛 ----
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
let storedKey = '';
let lastFetch = null;
const bgStore = {};
const bgChrome = {
  storage: {
    local: {
      get: async (keys) => {
        const out = {};
        for (const k of [].concat(keys)) {
          if (k === 'dfyGroqKeyV1' && storedKey) out[k] = storedKey;
          else if (k in bgStore) out[k] = bgStore[k];
        }
        return out;
      },
      set: async (obj) => { Object.assign(bgStore, obj); },
      remove: async (k) => { delete bgStore[k]; },
    },
    onChanged: { addListener: () => {} },
  },
  runtime: { onInstalled: { addListener: () => {} }, onMessage: { addListener: () => {} }, reload: () => {} },
  scripting: {}, tabs: { query: async () => [] },
};
const sandbox = {
  chrome: bgChrome, console, setTimeout, clearTimeout, AbortController, atob, TextEncoder, crypto,
  fetch: async (url, opts) => {
    lastFetch = { url, opts };
    if (storedKey === 'bad') return { ok: false, status: 401, headers: { get: () => null }, json: async () => ({}) };
    return {
      ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ choices: [{ message: { content: '译文OK' } }] }),
    };
  },
};
vm.createContext(sandbox);
vm.runInContext(bg + '\nglobalThis.__bg = { dfyGroqTranslate, dfyGroqSystemPrompt };', sandbox);
let br = await sandbox.__bg.dfyGroqTranslate({ text: '你好', tl: 'ru' });
assert.equal(br.ok, false); assert.equal(br.error, 'no-key'); assert.equal(lastFetch, null);
console.log('PASS bg no-key no request');
storedKey = 'bad';
br = await sandbox.__bg.dfyGroqTranslate({ text: '你好', tl: 'ru' });
assert.equal(br.ok, false); assert.equal(br.status, 401);
console.log('PASS bg wrong-key 401');
storedKey = 'test-key-not-real';
br = await sandbox.__bg.dfyGroqTranslate({ text: '量大价优', tl: 'ru' });
assert.equal(br.ok, true); assert.equal(br.text, '译文OK');
assert.equal(lastFetch.url, 'https://api.groq.com/openai/v1/chat/completions');
const body = JSON.parse(lastFetch.opts.body);
assert.equal(body.model, 'openai/gpt-oss-120b');
assert.equal(body.reasoning_effort, 'low');
assert.equal(body.include_reasoning, false);
assert.match(body.messages[0].content, /Russian/);
assert.match(body.messages[0].content, /ONLY the translation/);
console.log('PASS bg request shape');

console.log('PASS groq fallback + background 全部');
