import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
let n = 0; const pass = (m) => { n++; console.log('PASS', m); };
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
const helper = fs.readFileSync(new URL('../helper/voice-helper.py', import.meta.url), 'utf8');

// 1 上下文加深6条 + 总长截断（代码审查断言 + background 截断行为）
assert.match(content, /idx - 4, idx - 3, idx - 2, idx - 1, idx \+ 1, idx \+ 2/);
assert.match(content, /out\.join\('\\n'\)\.length > 1200/);
assert.match(bg, /slice\(-6\)/);
pass('1 上下文最近约6条+总长截断');

// background 沙箱：个人纠正/俚语/人名注入
let store = { dfyGroqKeyV1: 'g-not-real',
  dfyUserGlossaryV1: [{ from: 'тонаж', to: '吨位' }] };
let fetchLog = [];
const resp = (json) => ({ ok: true, status: 200,
  headers: { get: () => null }, json: async () => json });
const sandbox = { console, setTimeout, clearTimeout, AbortController, atob,
  TextEncoder, crypto,
  chrome: { storage: { local: {
      get: async (keys) => { const o = {}; for (const k of [].concat(keys)) if (k in store) o[k] = store[k]; return o; },
      set: async (o) => Object.assign(store, o), remove: async (k) => delete store[k] },
    onChanged: { addListener: () => {} } },
    runtime: { onInstalled: { addListener: () => {} }, onMessage: { addListener: () => {} }, reload: () => {} },
    scripting: {}, tabs: { query: async () => [] } },
  fetch: async (url, opts) => { fetchLog.push({ url, opts });
    return resp({ choices: [{ message: { content: '译文200' } }] }); } };
vm.createContext(sandbox);
vm.runInContext(bg + '\nglobalThis.__bg = { dfyLlmTranslate, dfyLlmSystemPrompt, dfyUserGlossaryPrompt };', sandbox);
const B = sandbox.__bg;
const prompt = B.dfyLlmSystemPrompt('zh-CN', false,
  { userGlossary: [{ from: 'тонаж', to: '吨位' }] });
assert.match(prompt, /USER CORRECTION MEMORY \(highest priority/);
assert.match(prompt, /тонаж = 吨位/);
assert.equal(B.dfyUserGlossaryPrompt([]), '', '无条目零影响');
pass('2 个人纠正记忆优先注入、无条目零影响');
for (const t of ['спс', 'щас', 'pls', 'asap', 'рахмет', 'mix two languages',
  'Personal names', 'Алматы=Almaty']) assert.ok(prompt.includes(t), t);
pass('4 俚语缩写混语+人名地名不乱译');
let r = await B.dfyLlmTranslate({ text: 'тонаж 200', tl: 'zh-CN',
  context: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] });
assert.equal(r.ok, true);
const sent = JSON.parse(fetchLog[0].opts.body);
assert.ok(!sent.messages[1].content.includes('\na\n'), 'context capped at 6');
assert.match(sent.messages[0].content, /тонаж = 吨位/, 'storage glossary read by bg');
pass('1/2 background 上下文截6条+读本机纠正记忆');

// content 翻译块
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
let dfyUserGlossary = [];
const dfyGlossaryHash = () => dfyUserGlossary.length ? ':ug1' : '';
let googleQ = [];
async function fetchText(url) { const q = decodeURIComponent(url); googleQ.push(q);
  const t = q.includes('DFYG1') ? '[[DFYG1]]不允许这样装200' : '免费译文200';
  return JSON.stringify([[[t, 'x']]]); }
let llmBehavior; let llmMsgs = [];
globalThis.chrome = { storage: { local: { get: (k, cb) => cb({ dfyGroqKeyV1: 'g' }) },
    onChanged: { addListener: () => {} } },
  runtime: { sendMessage: async (msg) => { llmMsgs.push(msg); return llmBehavior(msg); } } };
globalThis.document = { querySelectorAll: () => [] };
// eslint-disable-next-line no-eval
eval(block + '\nglobalThis.__t = { translate, translateWithMeta, dfyNumbersOk, dfySetLlmEnabled, dfyKickUpgrades, dfyUpgradeState, dfyLlmStarts, prepareSource };');
const T = globalThis.__t;
await new Promise((res) => setTimeout(res, 10));

// 5 数字核对
assert.equal(T.dfyNumbersOk('200 штук по 150 $', '200樘，每樘150 $'), true);
assert.equal(T.dfyNumbersOk('1 000 штук 1,5 кг', '1000樘 1.5公斤'), true);
assert.equal(T.dfyNumbersOk('200 штук', '300樘'), false);
assert.equal(T.dfyNumbersOk('200 штук', '200樘 50'), false, '多数字也不过');
assert.equal(T.dfyNumbersOk('цена 150 $', '价格150'), false, '货币丢了不过');
assert.equal(T.dfyNumbersOk('2050x960', '2050×960'), true);
pass('5 数字/单位/货币二次核对判定');
// 数字不一致重译一次仍不一致未锁定
cache.clear(); llmMsgs = [];
llmBehavior = async () => ({ ok: true, text: '需要200樘门另加50', provider: 'groq' });
let meta = await T.translateWithMeta('Нам надо 200 дверей пожалуйста',
  'auto', 'zh-CN', { inbound: true });
assert.equal(meta.locked, false); assert.doesNotMatch(meta.text, /未锁定|数字核对未过/);
assert.equal(llmMsgs.length, 2, '重译一次'); assert.equal(cache.size, 0);
pass('5 数字不一致重译一次仍不锁、显示无小字');
// 出站数字核对且文本不带小字
llmBehavior = async () => ({ ok: true, text: 'Нужно 200 дверей и ещё 50', provider: 'groq' });
meta = await T.translateWithMeta('需要200樘门', 'zh-CN', 'ru', {});
assert.equal(meta.locked, false); assert.doesNotMatch(meta.text, /未锁定/);
pass('5 出站核对且不带未锁定小字进输入框');

// 6 免费未锁定+自动升级上限冷却
T.dfySetLlmEnabled('groq', false, false);
cache.clear(); googleQ = [];
meta = await T.translateWithMeta('Хорошо пришлите каталог 200',
  'auto', 'zh-CN', { inbound: true });
assert.equal(meta.locked, false); assert.doesNotMatch(meta.text, /未锁定|免费翻译/);
assert.equal(cache.size, 0, '免费不进长久缓存');
assert.equal(T.dfyUpgradeState.size, 1);
const st = [...T.dfyUpgradeState.values()][0];
assert.ok(st.next > Date.now(), '冷却中不立刻重试');
T.dfySetLlmEnabled('groq', true, false);
T.dfyLlmStarts.length = 0;
llmBehavior = async () => ({ ok: true, text: '好的，请发目录200', provider: 'groq' });
await T.dfyKickUpgrades();
assert.equal(T.dfyUpgradeState.size, 0);
assert.match(await T.translate('Хорошо пришлите каталог 200', 'auto', 'zh-CN',
  { inbound: true }), /请发目录/);
pass('6 免费不锁无小字、大模型可用自动升级锁定');

// 2 免费链路纠正记忆占位保护
T.dfySetLlmEnabled('groq', false, false);
dfyUserGlossary = [{ from: 'тонаж', to: '吨位' }];
cache.clear(); googleQ = [];
const out = await T.translate('На это тонаж не позволяет 200', 'auto', 'zh-CN',
  { inbound: true });
assert.ok(!googleQ.join(' ').includes('тонаж'), 'free chain placeholder');
assert.match(out, /吨位/);
dfyUserGlossary = [];
pass('2 免费链路纠正记忆固定译法');

// 4 俚语预处理
assert.match(T.prepareSource('спс щас скока', 'auto', 'zh-CN'), /спасибо сейчас сколько/);
assert.match(T.prepareSource('pls thx asap', 'en', 'zh-CN'), /please thanks as soon as possible/);
pass('4 俚语缩写预处理展开');

// 3 语音：helper 词汇提示 + 同音扩充 + 低置信不锁定
for (const t of ['электронный замок', 'толщина стального листа', 'тоннаж',
  'растаможка', 'Бишкек']) assert.ok(helper.includes(t), t);
assert.match(content, /data\.confidence < -0\.85/);
assert.match(content, /lockedZh = \(meta\.locked && !uncertain\)/);
for (const t of ['кантейнер', 'отгруска', 'скитка', 'расмер']) {
  assert.ok(content.includes("'" + t + "'"), t);
}
pass('3 语音门业词提示+同音扩充+低置信不锁定');

// 7 重译入口
assert.match(content, /redo\.textContent = '重译'/);
assert.match(content, /cache\.delete\(key\); dfySessionCache\.delete\(key\)/);
assert.match(content, /transcribeVoice\(entry, false, true\)/);
assert.match(content, /我的纠正记忆（原文=固定译法）/);
pass('7 文字/语音重译按钮+设置纠正记忆列表');

console.log('ALL PASS integration-568', n + '/' + n);
