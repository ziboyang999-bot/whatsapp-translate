import fs from 'node:fs';
import assert from 'node:assert/strict';

const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const start = content.indexOf('  // ---------- v5.3.0 自然商务翻译 ----------');
const endMarker = '  // ---------- 消息行定位（多重兜底） ----------';
const end = content.indexOf(endMarker);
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
let dfyUserGlossary = []; const dfyGlossaryHash = () => ''; const strongHashOf = (t) => t; const dfyWaitCache = async () => {};
async function fetchText(url, timeoutMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs || 4000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('http ' + r.status);
    return await r.text();
  } finally { clearTimeout(timer); }
}

// eslint-disable-next-line no-eval
eval(block + '\nglobalThis.__dfyTest = { translateNatural, viaGoogle, prepareSource, polishTranslation, preservesCritical, scoreTranslation };');
const { translateNatural, viaGoogle, preservesCritical } = globalThis.__dfyTest;

const cases = [
  ['zh-CN', 'ru', '这个价格确实做不了，量大一点我可以再跟工厂申请一下。'],
  ['zh-CN', 'ru', '您把门洞宽高发我，我按960×2050给您算，50樘的出厂价，型号MM-8011。'],
  ['zh-CN', 'ru', '先付30%定金，尾款发货前付清，生产大概25天。'],
  ['zh-CN', 'en', '样品可以做，但运费要您承担，后面下单可以抵扣。'],
  ['auto', 'zh-CN', 'Сколько будет до Алматы с доставкой? Нам надо 200 штук, только чтобы замок был турецкий.'],
  ['auto', 'zh-CN', 'Дорого получается, у конкурентов дешевле. Что можете сделать по цене?'],
  ['auto', 'zh-CN', 'Can you do 960 by 2050 with a thicker steel sheet? Please quote FOB Shanghai.'],
  ['zh-CN', 'ru', '目录发您了，看中哪款把型号发我，我直接报准确价。'],
  ['zh-CN', 'en', '我们做批发和 OEM 定制，尺寸、颜色、锁具都能按您的要求改，运费另算。'],
  ['auto', 'zh-CN', 'Нужна дверь 960×2050, сталь 1,5 мм, замок турецкий, ручка справа, петли скрытые.'],
  ['zh-CN', 'ru', '这款含运费到阿拉木图，200樘，每樘185美元，交期30天。'],
  ['auto', 'zh-CN', 'What is your MOQ and lead time? Can the sample fee be deducted from the first order?'],
  ['zh-CN', 'ru', '价格按樘算，是工厂出厂价。您告诉我型号、尺寸和数量，我马上给您算准确价格。'],
  ['auto', 'zh-CN', 'Скільки буде з доставкою до Києва? Треба 100 дверей, замок турецький.'],
  ['zh-CN', 'ru', '型号TR-2026，尺寸960×2050，电话+86 132 2755 2911，链接https://example.com/door'],
  ['zh-CN', 'en', '门框和门扇都加厚，钢板1.5mm，木饰面，土耳其锁具，把手在右边。'],
  // v5.6.4 长消息整条：多段+列表+链接+电话，译文必须含链接电话且不只剩最后一句
  ['auto', 'zh-CN', 'Здравствуйте!\nСпасибо за обращение в компанию STOLYAR.KG.\nМы занимаемся изготовлением и установкой дверей в Бишкеке.\nЧтобы сделать предварительный расчёт, отправьте пожалуйста:\n• фото проёма\n• размеры (ширина × высота)\n• город или район\nПосле этого мы рассчитаем стоимость и предложим варианты.\nПодробнее о нашей работе можно посмотреть на сайте: https://stolyar.kg\nНаш телефон: +996 550 622 788'],
];

let passed = 0;
const startAt = Number(process.env.START_AT || 0);
for (const [sl, tl, text] of cases.slice(startAt)) {
  let before = '(旧链路请求失败)';
  if (!process.env.ONLY_NEW) { try { before = await viaGoogle(text, sl, tl); } catch (e) { before += ' ' + e.message; } }
  const after = (await translateNatural(text, sl, tl)).text;
  const criticalOk = preservesCritical(text, after);
  console.log(`\n[${sl} -> ${tl}] ${text}\n  改前: ${before}\n  改后: ${after}\n  关键信息: ${criticalOk ? '完整' : '缺失!'}`);
  assert(criticalOk, `critical tokens lost: ${text} => ${after}`);
  assert(after && !/\[\[DFY\d+\]\]/.test(after), 'placeholder leaked');
  passed++;
  await new Promise((resolve) => setTimeout(resolve, 650));
}
console.log(`\nPASS ${passed}/${cases.length} 组，关键信息全部完整`);
