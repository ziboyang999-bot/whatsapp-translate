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
let dfyUserGlossary = []; const dfyGlossaryHash = () => ''; const dfyWaitCache = async () => {};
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
console.log('ALL PASS typo-fix v5.6.3');

// 8. v5.6.3 全16语种易混词：每种一句带错拼 -> 纠正；正常句不改坏
const typoCases = [
  // [语种, 带错拼原句, 纠正后应含, 正常句]
  ['en', 'Send cataloge and wholsale price, contaner delivry?', 'catalogue and wholesale price, container delivery',
    'Please send the catalog and wholesale price'],
  ['uz', 'Eshik narh qancha, chegirna bormi, tolov qanday?', "narx qancha, chegirma bormi, to'lov qanday",
    'Eshik narxi qancha, chegirma bormi?'],
  ['kk', 'Есик бага канша, женилдик бар ма, толем калай?', 'Есік баға канша, жеңілдік бар ма, төлем калай',
    'Есік бағасы қанша, жеңілдік бар ма?'],
  ['ky', 'Эшик баасы канча, арзандату барбы, толом кандай?', 'арзандатуу барбы, төлөм кандай',
    'Эшик баасы канча, арзандатуу барбы?'],
  ['tg', 'Нархи дар чанд аст, расондан ва кулф дорад?', 'расонидан ва қулф дорад',
    'Нархи дар чанд аст, тахфиф дорад?'],
  ['tr', 'Celik kapi fiyat nedir, siparis ve odeme nasil?', 'Çelik kapı fiyat nedir, sipariş ve ödeme nasil',
    'Çelik kapı fiyatı nedir, indirim var mı?'],
  ['az', 'Qapi qiymet nedir, sifaris ve odenis nece?', 'Qapı qiymət nedir, sifariş ve ödəniş nece',
    'Qapı qiyməti nədir, endirim var?'],
  ['ar', 'كم سعر الباب، ارسل كتالوك وتكلفة شحنه', 'كتالوج وتكلفة شحنة',
    'كم سعر الباب، أرسل الكتالوج من فضلك'],
  ['fa', 'قيمت در چقدر است، دستگيره و قفل دارد؟', 'قیمت در چقدر است، دستگیره و قفل دارد',
    'قیمت در چقدر است، تخفیف دارد؟'],
  ['ur', 'دروازے کی قیمت کیا ہے، کیٹالاگ بھیجیں، ادایگی کیسے ہوگی؟', 'کیٹلاگ بھیجیں، ادائیگی کیسے',
    'دروازے کی قیمت کیا ہے، رعایت ملے گی؟'],
  ['es', 'Envia catalogo y presio al por mayor, desuento?', 'catálogo y precio al por mayor, descuento',
    'Envía el catálogo y el precio al por mayor'],
  ['pt', 'Envia catalogo e preco no atacado, macaneta incluida?', 'catálogo e preço no atacado, maçaneta incluida',
    'Envia o catálogo e o preço no atacado'],
  ['fr', 'Envoyez le catalogue et le prix, livrason et paiemment?', 'livraison et paiement',
    'Envoyez le catalogue et le prix de livraison'],
  ['de', 'Bitte Kattalog und Preis, Lieferrung und Zahlug?', 'Katalog und Preis, Lieferung und Zahlung',
    'Bitte Katalog und Preis mit Lieferung'],
  ['uk', 'Яка цина дверей, замовленя і знижка?', 'ціна дверей, замовлення і знижка',
    'Яка ціна дверей, є знижка?'],
  ['zh', '一个集装相能装多少樘门？', '集装箱能装多少樘门', '一个集装箱能装多少樘门？'],
];
for (const [lang, wrong, expect, normal] of typoCases) {
  const fixed = prepareSource(wrong, 'auto', 'zh-CN');
  assert.ok(fixed.includes(expect), `${lang} typo fix: ${fixed} should include ${expect}`);
  const untouched = prepareSource(normal, 'auto', 'zh-CN');
  // 正常句只允许既有展开规则（如中文补句号），核心词不得被改
  for (const w of normal.replace(/[？?，。]/g, ' ').split(/\s+/).filter(Boolean)) {
    assert.ok(untouched.includes(w), `${lang} normal word changed: ${w} in ${untouched}`);
  }
  console.log(`PASS ${lang} 纠错+正常句不改坏`);
}
// 正常词同形不误改：俄文 жук(甲虫) 不是哈萨克 жүк(货物)
assert.equal(prepareSource('Жук на двери', 'auto', 'zh-CN'), 'Жук на двери');
console.log('PASS 正常词同形不误改');
// 提示词含16语种术语
for (const needle of ['eshik/narx', 'есік/баға', 'эшик/баа', 'дар/нарх', 'kapı/fiyat',
  'qapı/qiymət', 'باب/سعر', 'در/قیمت', 'دروازہ/قیمت', 'puerta/precio', 'porta/preço',
  'porte/prix', 'Tür/Preis', 'двері/ціна', 'contaner=container']) {
  assert.ok(bg.includes(needle), 'prompt missing lang terms: ' + needle);
}
console.log('PASS 提示词16语种术语');
console.log('ALL PASS typo-fix 16语种 v5.6.8');
