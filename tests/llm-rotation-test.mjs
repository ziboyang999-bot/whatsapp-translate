import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

// ---------- content.js：任一家 Key 开启 / 失败回退 / 缓存 ----------
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const start = content.indexOf('  // ---------- v5.3.0 自然商务翻译 ----------');
const end = content.indexOf('  // ---------- 消息行定位（多重兜底） ----------');
assert(start > 0 && end > start, 'translation block not found');
const block = content.slice(start, end);
const normalizeZh = (t) => (t || '').split('\n').map((l) => l.trim()).join('\n')
  .replace(/\n{2,}/g, '\n').trim();
const guessLang = (t) => (/[\u0400-\u04ff]/.test(t) ? 'ru' : 'en');
const hashOf = (t) => t.length + ':' + t;
const cache = new Map(); const pending = new Map(); const failInfo = new Map();
const persistCache = () => {};
const strongHashOf = (t) => 's' + t.length + ':' + t; // v5.6.6 强哈希桩
const dfyWaitCache = async () => {};
let dfyUserGlossary = []; const dfyGlossaryHash = () => ''; // v5.6.6 长久缓存已读回桩
let googleCalls = 0;
async function fetchText() {
  googleCalls++;
  return JSON.stringify([[['GOOGLE-FALLBACK 200 дверей', 'x']]]);
}
let llmBehavior = async () => ({ ok: true, text: 'LLM: нужно 200 дверей, замок турецкий', provider: 'gemini' });
let llmCalls = 0; let lastMsgType = '';
globalThis.chrome = {
  storage: {
    // 只填 Gemini 一家也要开启大模型
    local: { get: (k, cb) => cb({ dfyGeminiKeyV1: 'test-gemini-not-real' }) },
    onChanged: { addListener: () => {} },
  },
  runtime: { sendMessage: async (msg) => { llmCalls++; lastMsgType = msg.type; return llmBehavior(msg); } },
};
globalThis.document = { querySelectorAll: () => [] };
// eslint-disable-next-line no-eval
eval(block + '\nglobalThis.__dfyTest = { translateNatural, translate, dfySetLlmEnabled, dfySetGroqEnabled, cachedZh };');
const { translateNatural, translate, dfySetLlmEnabled, cachedZh } = globalThis.__dfyTest;
await new Promise((r) => setTimeout(r, 10));
const SRC = 'Нам надо 200 штук, замок турецкий';
let r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, true); assert.match(r.text, /LLM/); assert.equal(googleCalls, 0);
assert.equal(lastMsgType, 'dfy-llm-translate');
console.log('PASS content only-gemini enables llm');
// 两家都失败（后台返回失败）→ 回退 Google
llmBehavior = async () => ({ ok: false, status: 429, error: 'gemini http 429' });
r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, false); assert.match(r.text, /GOOGLE-FALLBACK/);
console.log('PASS content llm-fail google fallback');
// 关键信息丢失 → 回退
llmBehavior = async () => ({ ok: true, text: '需要很多门，锁是土耳其的' });
r = await translateNatural(SRC, 'auto', 'zh-CN');
assert.equal(r.llm, false);
console.log('PASS content critical-loss fallback');
// 缓存命中零请求
cache.clear(); llmCalls = 0; googleCalls = 0;
llmBehavior = async () => ({ ok: true, text: 'LLM: нужно 200 дверей, замок турецкий' });
assert.match(await translate(SRC, 'auto', 'zh-CN'), /LLM/);
assert.match(await translate(SRC, 'auto', 'zh-CN'), /LLM/);
assert.equal(llmCalls, 1); assert.equal(googleCalls, 0); assert.match(cachedZh(SRC), /LLM/);
console.log('PASS content llm cache');
// 都没填 → 免费链路
dfySetLlmEnabled('gemini', false, false); dfySetLlmEnabled('groq', false, false);
cache.clear(); llmCalls = 0; googleCalls = 0;
assert.match(await translate(SRC, 'auto', 'zh-CN'), /GOOGLE-FALLBACK/);
assert.equal(llmCalls, 0); assert.ok(googleCalls > 0);
console.log('PASS content no-key free chain');
// 预置话术人工译文
dfySetLlmEnabled('groq', true, false); llmCalls = 0;
r = await translateNatural('谢谢您的信任，有任何问题随时联系我。', 'zh-CN', 'ru');
assert.match(r.text, /Спасибо за доверие/); assert.equal(llmCalls, 0);
console.log('PASS content preset phrase manual');

// ---------- background.js：双家轮换 / 冷却 / 错 Key / 请求形状 ----------
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
let store = {};
let fetchLog = [];
let groqResp; let geminiResp;
const resp = (status, json, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: (n) => headers[String(n).toLowerCase()] || null },
  json: async () => json,
});
const groqOk = () => resp(200, { choices: [{ message: { content: 'GROQ译文200' } }] });
const geminiOk = () => resp(200, {
  candidates: [{ content: { parts: [{ text: '思考', thought: true }, { text: 'GEMINI译文200' }] } }],
});
const sandbox = {
  console, setTimeout, clearTimeout, AbortController, atob, TextEncoder, crypto,
  chrome: {
    storage: {
      local: {
        get: async (keys) => {
          const out = {};
          for (const k of [].concat(keys)) if (k in store) out[k] = store[k];
          return out;
        },
        set: async (obj) => { Object.assign(store, obj); },
        remove: async (k) => { delete store[k]; },
      },
      onChanged: { addListener: () => {} },
    },
    runtime: { onInstalled: { addListener: () => {} }, onMessage: { addListener: () => {} }, reload: () => {} },
    scripting: {}, tabs: { query: async () => [] },
  },
  fetch: async (url, opts) => {
    fetchLog.push({ url, opts });
    if (url.includes('api.groq.com')) return groqResp();
    if (url.includes('generativelanguage.googleapis.com')) return geminiResp();
    throw new Error('unexpected url ' + url);
  },
};
vm.createContext(sandbox);
vm.runInContext(bg + '\nglobalThis.__bg = { dfyLlmTranslate, dfyLlmStatus, dfyGroqTranslate };', sandbox);
const { dfyLlmTranslate, dfyLlmStatus } = sandbox.__bg;
const reset = (s) => { store = { ...s }; fetchLog = []; groqResp = groqOk; geminiResp = geminiOk; };

// 无 Key：不发请求
reset({});
let br = await dfyLlmTranslate({ text: '你好', tl: 'ru' });
assert.equal(br.ok, false); assert.equal(br.error, 'no-key'); assert.equal(fetchLog.length, 0);
console.log('PASS bg no-key');
// 只有 Gemini：走 Gemini，Key 在 header 不在 URL，模型/thinking 正确
reset({ dfyGeminiKeyV1: 'gem-key-not-real' });
br = await dfyLlmTranslate({ text: '量大价优200樘', tl: 'ru' });
assert.equal(br.ok, true); assert.equal(br.provider, 'gemini'); assert.equal(br.text, 'GEMINI译文200');
assert.equal(fetchLog.length, 1);
assert.match(fetchLog[0].url, /models\/gemini-3\.5-flash-lite:generateContent$/);
assert.ok(!fetchLog[0].url.includes('gem-key-not-real'), 'key must not be in URL');
assert.equal(fetchLog[0].opts.headers['x-goog-api-key'], 'gem-key-not-real');
const gbody = JSON.parse(fetchLog[0].opts.body);
assert.equal(gbody.generationConfig.thinkingConfig.thinkingLevel, 'MINIMAL');
assert.equal(gbody.generationConfig.thinkingConfig.includeThoughts, false);
assert.match(gbody.systemInstruction.parts[0].text, /Russian/);
assert.match(gbody.systemInstruction.parts[0].text, /ONLY the translation/);
console.log('PASS bg only-gemini + header/model/thinking');
// 两家都有：Groq 优先成功，不碰 Gemini
reset({ dfyGroqKeyV1: 'groq-key-not-real', dfyGeminiKeyV1: 'gem-key-not-real' });
br = await dfyLlmTranslate({ text: '你好200', tl: 'ru' });
assert.equal(br.provider, 'groq'); assert.equal(fetchLog.length, 1);
assert.match(fetchLog[0].url, /api\.groq\.com/);
console.log('PASS bg groq first');
// Groq 429 → 切 Gemini；下一次冷却中直接 Gemini（不再撞 Groq）
reset({ dfyGroqKeyV1: 'groq-key-not-real', dfyGeminiKeyV1: 'gem-key-not-real' });
groqResp = () => resp(429, {}, { 'retry-after': '600' });
br = await dfyLlmTranslate({ text: '你好200', tl: 'ru' });
assert.equal(br.provider, 'gemini'); assert.equal(fetchLog.length, 2);
fetchLog = [];
br = await dfyLlmTranslate({ text: '再来200', tl: 'ru' });
assert.equal(br.provider, 'gemini'); assert.equal(fetchLog.length, 1);
assert.match(fetchLog[0].url, /generativelanguage/);
let st = await dfyLlmStatus();
assert.equal(st.groq.enabled, true); assert.ok(st.groq.cooldownUntil > Date.now());
console.log('PASS bg groq-429 rotate + cooldown skip');
// Groq 错 Key 401 → 切 Gemini；下一次同错 Key 不重试；状态可见
reset({ dfyGroqKeyV1: 'bad-groq', dfyGeminiKeyV1: 'gem-key-not-real' });
groqResp = () => resp(401, {});
br = await dfyLlmTranslate({ text: '你好200', tl: 'ru' });
assert.equal(br.provider, 'gemini'); assert.equal(fetchLog.length, 2);
fetchLog = [];
br = await dfyLlmTranslate({ text: '再来200', tl: 'ru' });
assert.equal(br.provider, 'gemini'); assert.equal(fetchLog.length, 1);
st = await dfyLlmStatus();
assert.equal(st.groq.badKey, true); assert.equal(st.gemini.badKey, false);
assert.ok(!JSON.stringify(store.dfyLlmStateV1).includes('bad-groq'), 'state must not store raw key');
console.log('PASS bg wrong-key rotate + no retry + status');
// 两家都失败 → 返回失败（content 回退 Google）
reset({ dfyGroqKeyV1: 'groq-key-not-real', dfyGeminiKeyV1: 'gem-key-not-real' });
groqResp = () => resp(500, {}); geminiResp = () => resp(429, {});
br = await dfyLlmTranslate({ text: '你好200', tl: 'ru' });
assert.equal(br.ok, false); assert.equal(fetchLog.length, 2);
console.log('PASS bg both-fail returns failure');
// Gemini 错 Key 单家 → 失败且标记
reset({ dfyGeminiKeyV1: 'bad-gem' });
geminiResp = () => resp(403, {});
br = await dfyLlmTranslate({ text: '你好200', tl: 'ru' });
assert.equal(br.ok, false); assert.equal(br.status, 403);
st = await dfyLlmStatus(); assert.equal(st.gemini.badKey, true);
console.log('PASS bg gemini wrong-key marked');

console.log('PASS llm rotation 全部');
