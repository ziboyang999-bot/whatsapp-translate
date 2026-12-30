import fs from 'node:fs';
import assert from 'node:assert/strict';

// v5.6.1 翻译先纠错：prepareSource 易混词修正 + polish 兜底 + 提示词审查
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
let lastGoogleQ = '';
async function fetchText(url) {
  lastGoogleQ = decodeURIComponent(new URL(url).searchParams.get('q') || '');
  // 模拟 Google 对纠正后原文的正常译文
  const map = [
    [/тоннаж/, 'Тоннаж не позволяет так грузить'],
    [/грузовик/, 'Этот груз поместится в 1 грузовик?'],
    [/общий вес/, 'Какой общий вес?'],
  ];
  let out = '译文:' + lastGoogleQ;
  if (/тоннаж/.test(lastGoogleQ)) out = '吨位不允许这样装';
  else if (/грузовик/.test(lastGoogleQ)) out = '这批货能装进1辆卡车吗？';
  else if (/общий вес/.test(lastGoogleQ)) out = '总重量是多少？';
  return JSON.stringify([[[out, 'x']]]);
}
globalThis.chrome = undefined;
globalThis.document = { querySelectorAll: () => [] };
// eslint-disable-next-line no-eval
eval(block + '\nglobalThis.__dfyTest = { prepareSource, polishTranslation, translateNatural, scoreTranslation };');
const { prepareSource, polishTranslation, translateNatural, scoreTranslation } = globalThis.__dfyTest;

// 1. 核心句：тонаж 纠正为 тоннаж
assert.equal(prepareSource('На это тонаж не позволяет', 'auto', 'zh-CN'),
  'На это тоннаж не позволяет');
console.log('PASS тонаж→тоннаж');
// 2. 正常句不改坏
assert.equal(prepareSource('Этот груз на 1 грузовик поместится?', 'auto', 'zh-CN'),
  'Этот груз на 1 грузовик поместится?');
assert.equal(prepareSource('Сколько общий вес там', 'auto', 'zh-CN'),
  'Сколько общий вес там');
assert.equal(prepareSource('Нужен тон потише, пожалуйста', 'auto', 'zh-CN'),
  'Нужен тон потише, пожалуйста'); // тон 语气正常词不动
assert.equal(prepareSource('Вес 28,6 тонны', 'auto', 'zh-CN'), 'Вес 28,6 тонны');
console.log('PASS 正常句不改坏');
// 3. 其他拼写错误
assert.match(prepareSource('Сколька стоит кантейнер до Алматы?', 'auto', 'zh-CN'),
  /Сколько стоит контейнер/);
assert.match(prepareSource('Пришлите католог и скитку', 'auto', 'zh-CN'),
  /каталог и скидку/);
assert.match(prepareSource('Какая толшина стали и расмер двери?', 'auto', 'zh-CN'),
  /толщина стали и размер/);
console.log('PASS 其他易混词纠正');
// 4. polish 兜底：旧错译文改回吨位
assert.equal(polishTranslation('语气不允许这样做', 'На это тонаж не позволяет', 'auto', 'zh-CN'),
  '吨位不允许这样装');
console.log('PASS polish 吨位兜底');
// 5. 免费链路全程：纠正后喂 Google，译文含吨位
let r = await translateNatural('На это тонаж не позволяет', 'auto', 'zh-CN');
assert.match(lastGoogleQ, /тоннаж/); assert.match(r.text, /吨位/); assert.doesNotMatch(r.text, /语气/);
r = await translateNatural('Этот груз на 1 грузовик поместится?', 'auto', 'zh-CN');
assert.match(r.text, /卡车/);
r = await translateNatural('Сколько общий вес там', 'auto', 'zh-CN');
assert.match(r.text, /总重量/);
console.log('PASS 免费链路三句');
// 6. 评分：吨位译文高于语气译文
assert.ok(scoreTranslation('吨位不允许这样装', 'На это тонаж не позволяет', 'auto', 'zh-CN') >
  scoreTranslation('语气不允许这样做', 'На это тонаж не позволяет', 'auto', 'zh-CN'));
console.log('PASS 术语评分');
// 7. 大模型提示词含纠错规则与示例
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
for (const needle of ['silently correct obvious typos', 'тонаж', 'тоннаж', 'tonnage',
  'грузовик', 'поместится', 'общий вес', 'never translate a misspelled word literally']) {
  assert.ok(bg.includes(needle), 'prompt missing: ' + needle);
}
console.log('PASS 大模型提示词纠错规则');
console.log('ALL PASS typo-fix v5.6.1');
