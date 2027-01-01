import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
let n = 0; const pass = (m) => { n++; console.log('PASS', m); };
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
assert.doesNotMatch(content + bg, /选这版|dfyLlmVote|双模型投票（入站/);

// ---------- background：上下文拼装 / 术语表 / 难句思考 / 回译校验 ----------
let store = {}; let fetchLog = [];
let groqResp; let geminiResp;
const resp = (status, json, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: (h) => headers[String(h).toLowerCase()] || null },
  json: async () => json,
});
const groqOk = (t) => () => resp(200, { choices: [{ message: { content: t } }] });
const geminiOk = (t) => () => resp(200, { candidates: [{ content: { parts: [{ text: t }] } }] });
const sandbox = {
  console, setTimeout, clearTimeout, AbortController, atob, TextEncoder, crypto,
  chrome: {
    storage: {
      local: {
        get: async (keys) => { const o = {}; for (const k of [].concat(keys)) if (k in store) o[k] = store[k]; return o; },
        set: async (o) => { Object.assign(store, o); },
        remove: async (k) => { delete store[k]; },
      },
      onChanged: { addListener: () => {} },
    },
    runtime: { onInstalled: { addListener: () => {} }, onMessage: { addListener: () => {} }, reload: () => {} },
    scripting: {}, tabs: { query: async () => [] },
  },
  fetch: async (url, opts) => {
    fetchLog.push({ url, opts });
    if (url.includes('api.groq.com')) return groqResp(opts);
    if (url.includes('generativelanguage.googleapis.com')) return geminiResp(opts);
    throw new Error('unexpected ' + url);
  },
};
vm.createContext(sandbox);
vm.runInContext(bg + '\nglobalThis.__bg = { dfyLlmTranslate, dfyLlmBackCheck, dfyLlmSystemPrompt };', sandbox);
const { dfyLlmTranslate, dfyLlmBackCheck, dfyLlmSystemPrompt } = sandbox.__bg;
const reset = (s) => { store = { ...s }; fetchLog = []; };
const BOTH = { dfyGroqKeyV1: 'groq-not-real', dfyGeminiKeyV1: 'gem-not-real' };

// 术语表注入：钢制入户门/电子锁/铰链/钢板厚度/樘/样品/吨位/装柜/FOB/出厂价/批发零售/门洞
const prompt = dfyLlmSystemPrompt('zh-CN', false, {});
for (const term of ['стальная входная дверь', 'электронный замок', 'петли',
  'толщина стального листа', 'образец', 'тоннаж', 'загрузка контейнера',
  'цена с завода', 'FOB', 'опт', 'розница', 'дверной проём', 'steel entrance door',
  'electronic lock', 'сталеві вхідні двері']) {
  assert.ok(prompt.includes(term), 'glossary missing ' + term);
}
assert.match(prompt, /silently correct obvious typos/); // 先纠语法保留
pass('门业术语表固定译法注入提示词');

// 上下文拼装：病句+下句要样品，请求带 [Context]/[Translate this]，提示词写死只译当前句
reset(BOTH);
groqResp = groqOk('中国那边你要什么样有什么样。'); geminiResp = geminiOk('不该调用');
let r = await dfyLlmTranslate({
  text: 'В Китае у вас как угодно', tl: 'zh-CN',
  context: ['И нам надо мне какие-то образцы, чтобы от вас получить.'],
});
assert.equal(r.ok, true); assert.match(r.text, /要什么样有什么样/);
const body = JSON.parse(fetchLog[0].opts.body);
assert.match(body.messages[1].content, /\[Context\][\s\S]*образцы[\s\S]*\[Translate this\]\nВ Китае у вас как угодно/);
assert.match(body.messages[0].content, /Translate ONLY the \[Translate this\] part/);
assert.equal(body.temperature, 0);
pass('上下文补全病句（mock 译出要什么样有什么样）');

// 无上下文照旧：不拼 Context 块
reset(BOTH); groqResp = groqOk('好的'); geminiResp = geminiOk('x');
await dfyLlmTranslate({ text: 'Хорошо', tl: 'zh-CN' });
assert.equal(JSON.parse(fetchLog[0].opts.body).messages[1].content, 'Хорошо');
pass('无上下文照旧直译');

// 难句路由：Groq reasoning medium + 两遍纠语法提示；简单句 low
reset(BOTH); groqResp = groqOk('译文200'); geminiResp = geminiOk('x');
await dfyLlmTranslate({ text: 'длинное предложение 200 штук 2050x960', tl: 'zh-CN', hard: true });
let b2 = JSON.parse(fetchLog[0].opts.body);
assert.equal(b2.reasoning_effort, 'medium');
assert.match(b2.messages[0].content, /two internal passes/);
reset(BOTH);
await dfyLlmTranslate({ text: 'Хорошо', tl: 'zh-CN' });
b2 = JSON.parse(fetchLog[0].opts.body);
assert.equal(b2.reasoning_effort, 'low');
assert.doesNotMatch(b2.messages[0].content, /two internal passes/);
// Gemini 难句 thinking LOW / 简单 MINIMAL
reset({ dfyGeminiKeyV1: 'gem-not-real' }); geminiResp = geminiOk('译文');
await dfyLlmTranslate({ text: 'hard 200', tl: 'zh-CN', hard: true });
assert.equal(JSON.parse(fetchLog[0].opts.body).generationConfig.thinkingConfig.thinkingLevel, 'LOW');
reset({ dfyGeminiKeyV1: 'gem-not-real' });
await dfyLlmTranslate({ text: 'Хорошо', tl: 'zh-CN' });
assert.equal(JSON.parse(fetchLog[0].opts.body).generationConfig.thinkingConfig.thinkingLevel, 'MINIMAL');
pass('难句更长思考+两遍纠语法，简单句快译不变');

// 回译校验：SAME / DIFF / 无 Key 未校验
reset(BOTH);
geminiResp = (opts) => {
  const sys = JSON.parse(opts.body).systemInstruction.parts[0].text;
  return /compare an original/.test(sys) ? geminiOk('SAME')() : geminiOk('Нам надо 200 дверей')();
};
let chk = await dfyLlmBackCheck({ source: 'Нам надо 200 дверей', translation: '需要200樘门', sl: 'ru', provider: 'groq' });
assert.deepEqual([chk.checked, chk.same], [true, true]);
geminiResp = (opts) => {
  const sys = JSON.parse(opts.body).systemInstruction.parts[0].text;
  return /compare an original/.test(sys) ? geminiOk('DIFF')() : geminiOk('Нам не надо дверей')();
};
chk = await dfyLlmBackCheck({ source: 'Нам надо 200 дверей', translation: '不需要门', sl: 'ru', provider: 'groq' });
assert.deepEqual([chk.checked, chk.same], [true, false]);
reset({});
chk = await dfyLlmBackCheck({ source: 'x', translation: 'y', sl: 'ru' });
assert.equal(chk.checked, false);
pass('回译校验 SAME/DIFF/无Key未校验');

// ---------- content：难句判定 / 缓存键含上下文 / 免费不带上下文 / 回译不过不锁 ----------
const start = content.indexOf('  // ---------- v5.3.0 自然商务翻译 ----------');
const end = content.indexOf('  // ---------- 消息行定位（多重兜底） ----------');
const block = content.slice(start, end);
const normalizeZh = (t) => (t || '').split('\n').map((l) => l.trim()).join('\n').replace(/\n{2,}/g, '\n').trim();
const guessLang = (t) => (/[\u0400-\u04ff]/.test(t) ? 'ru' : 'en');
const hashOf = (t) => t.length + ':' + t;
const cache = new Map(); const pending = new Map(); const failInfo = new Map();
const persistCache = () => {};
const strongHashOf = (t) => 's' + t.length + ':' + t;
const dfyWaitCache = async () => {};
let dfyUserGlossary = []; const dfyGlossaryHash = () => '';
let googleUrls = [];
async function fetchText(url) {
  googleUrls.push(url);
  return JSON.stringify([[['GOOGLE译文200', 'x']]]);
}
let llmBehavior; let backBehavior; let llmMsgs = [];
globalThis.chrome = {
  storage: {
    local: { get: (k, cb) => cb({ dfyGroqKeyV1: 'g-not-real', dfyGeminiKeyV1: 'q-not-real' }) },
    onChanged: { addListener: () => {} },
  },
  runtime: { sendMessage: async (msg) => {
    if (msg.type === 'dfy-llm-backcheck') return backBehavior(msg);
    llmMsgs.push(msg); return llmBehavior(msg);
  } },
};
globalThis.document = { querySelectorAll: () => [] };
// eslint-disable-next-line no-eval
eval(block + '\nglobalThis.__dfyTest = { translate, translateWithMeta, dfyIsHardSentence, dfyCacheKeyOf, dfySetLlmEnabled, cachedZh };');
const T = globalThis.__dfyTest;
await new Promise((res) => setTimeout(res, 10));

// 难句判定
assert.equal(T.dfyIsHardSentence('Хорошо'), false);
assert.equal(T.dfyIsHardSentence('В Китае у вас как угодно'), false); // 病句靠上下文
assert.equal(T.dfyIsHardSentence('Нам надо 200 штук размер 2050x960 цена 150'), true);
assert.equal(T.dfyIsHardSentence('x'.repeat(120)), true);
assert.equal(T.dfyIsHardSentence('коротко', { uncertain: true }), true);
pass('难句判定（长/数字型号/听不清）');

// 缓存键含上下文：同句不同上下文不同键，无上下文键不变
const k0 = T.dfyCacheKeyOf('В Китае у вас как угодно', 'auto', 'zh-CN', false, []);
const k1 = T.dfyCacheKeyOf('В Китае у вас как угодно', 'auto', 'zh-CN', false, ['надо образцы']);
const k2 = T.dfyCacheKeyOf('В Китае у вас как угодно', 'auto', 'zh-CN', false, ['другой контекст']);
assert.notEqual(k1, k0); assert.notEqual(k1, k2);
assert.equal(k0, T.dfyCacheKeyOf('В Китае у вас как угодно', 'auto', 'zh-CN', false));
pass('缓存键含上下文哈希');

// 带上下文入站：context 只发大模型；译文锁定；换上下文重译
cache.clear(); llmMsgs = [];
llmBehavior = async () => ({ ok: true, text: '中国那边你要什么样有什么样。', provider: 'groq' });
let out = await T.translate('В Китае у вас как угодно', 'auto', 'zh-CN',
  { inbound: true, context: ['И нам надо образцы получить.'] });
assert.match(out, /要什么样有什么样/);
assert.deepEqual(llmMsgs[0].context, ['И нам надо образцы получить.']);
assert.equal(llmMsgs[0].hard, false);
out = await T.translate('В Китае у вас как угодно', 'auto', 'zh-CN',
  { inbound: true, context: ['И нам надо образцы получить.'] });
assert.equal(llmMsgs.length, 1, '同上下文命中缓存');
await T.translate('В Китае у вас как угодно', 'auto', 'zh-CN',
  { inbound: true, context: ['Совсем другой разговор.'] });
assert.equal(llmMsgs.length, 2, '上下文变了重译');
pass('上下文只发大模型、同上下文命中、变上下文重译');

// 免费链路不带上下文：无 Key 时 Google 请求不含上下文原文
T.dfySetLlmEnabled('groq', false, false); T.dfySetLlmEnabled('gemini', false, false);
cache.clear(); googleUrls = [];
await T.translate('Хорошо пришлите каталог', 'auto', 'zh-CN',
  { inbound: true, context: ['SECRET-CONTEXT-TEXT'] });
assert.ok(googleUrls.length > 0);
assert.ok(!googleUrls.join(' ').includes('SECRET'), 'free chain must not carry context');
T.dfySetLlmEnabled('groq', true, false); T.dfySetLlmEnabled('gemini', true, false);
pass('免费链路不带上下文');

// 难句回译不过：重译一次仍不过 -> 不锁不进长久缓存，显示无小字
cache.clear(); llmMsgs = [];
llmBehavior = async () => ({ ok: true, text: '需要200樘门2050x960', provider: 'groq' });
backBehavior = async () => ({ ok: true, checked: true, same: false });
const HARD = 'Нам надо 200 штук размер 2050x960 замок турецкий цена хорошая';
const meta = await T.translateWithMeta(HARD, 'auto', 'zh-CN', { inbound: true, context: [] });
assert.equal(meta.locked, false);
assert.doesNotMatch(meta.text, /未锁定|回译校验未过/);
assert.equal(cache.size, 0, '回译未过不进长久缓存');
assert.equal(llmMsgs.length, 2, '重译一次');
assert.equal(llmMsgs[1].retry, true);
assert.equal(llmMsgs[0].hard, true);
pass('难句回译不过重译一次仍不过不锁');

// 难句回译过：锁定进长久缓存
cache.clear();
backBehavior = async () => ({ ok: true, checked: true, same: true });
const meta2 = await T.translateWithMeta(HARD + ' пожалуйста', 'auto', 'zh-CN', { inbound: true });
assert.equal(meta2.locked, true); assert.equal(cache.size, 1);
// 简单句不回译校验
let backCalls = 0;
backBehavior = async () => { backCalls++; return { ok: true, checked: true, same: true }; };
await T.translate('Хорошо, ждём каталог', 'auto', 'zh-CN', { inbound: true });
assert.equal(backCalls, 0, '简单句不回译');
pass('难句回译过锁定、简单句不校验');

console.log('ALL PASS accuracy', n + '/' + n);
