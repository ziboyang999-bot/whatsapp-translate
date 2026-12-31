import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let JSDOM;
for (const candidate of [process.env.JSDOM_PATH, '/tmp/dfy-test-deps/node_modules/jsdom', 'jsdom']) {
  if (!candidate) continue;
  try { ({ JSDOM } = require(candidate)); break; } catch (e) { /* try next */ }
}
assert(JSDOM, 'jsdom not available; set JSDOM_PATH');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.NodeFilter = dom.window.NodeFilter;

const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
function slice(startMarker, endMarker) {
  const start = content.indexOf(startMarker);
  const end = content.indexOf(endMarker, start);
  assert(start >= 0 && end > start, `markers not found: ${startMarker}`);
  return content.slice(start, end);
}
const code = [
  slice('  const hasTranslatableText', '  const guessLang'),
  slice('  function cleanText', '  function insertAnchor'),
].join('\n');
// eslint-disable-next-line no-eval
eval(code + '\nglobalThis.__dfyExtract = { extractText, hasTranslatableText, skipText };');
const { extractText, hasTranslatableText, skipText } = globalThis.__dfyExtract;

function row(html) {
  const el = document.createElement('div');
  el.setAttribute('data-id', 'false_123@c.us_ABC');
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}
const ui = '<div class="other-extension"><span>ic-扩展-更多</span><button>更多</button></div>';
const msg = (text) => `<div class="copyable-text" data-pre-plain-text="[16:00] +7: "><span class="selectable-text"><span dir="ltr">${text}</span></span></div>${ui}<span>16:00</span>`;

const skipCases = [
  '+77027920505',
  '13227552911',
  '+7 (702) 792-05-05',
  '+86 132 2755 2911',
  'https://example.com/door?id=123',
  'buyer@example.com',
  '123456',
  'MM-8011',
  '$185',
  '960×2050',
  '30%',
];
for (const text of skipCases) {
  const found = extractText(row(msg(text)));
  assert.equal(found && found.text, text, `extract mismatch for ${text}`);
  assert.equal(skipText(found.text), true, `should skip: ${text}`);
  assert.equal(hasTranslatableText(found.text), false, `should not translate: ${text}`);
  console.log('SKIP', text);
}

const mixed = [
  'Мой номер +77027920505, напишите мне',
  'Ссылка https://example.com/door, посмотрите модель',
  'Цена 185 долларов за дверь, нужно 200 штук',
  'OK',
  'Да',
];
for (const text of mixed) {
  const found = extractText(row(msg(text)));
  assert.equal(found && found.text, text, `mixed extract mismatch: ${text}`);
  assert.equal(skipText(found.text), false, `should translate mixed: ${text}`);
  console.log('TRANSLATE', text);
}

// 只有别家扩展 UI、没有消息正文节点：必须返回 null，绝不抓 UI 文案
assert.equal(extractText(row(ui)), null);
console.log('SKIP UI-only row -> null');

// 引用框外正文优先，引用里的号码不干扰
const quoted = row(
  '<div data-testid="quoted-message"><span class="selectable-text">+77027920505</span></div>' +
  msg('Сколько стоит доставка?'));
assert.equal(extractText(quoted).text, 'Сколько стоит доставка?');
console.log('TRANSLATE quoted body only');

// copyable-text 兜底仍可用，但不扫行内 UI
const fallback = row('<div class="copyable-text"><span dir="auto">Нужна цена</span></div>' + ui);
assert.equal(extractText(fallback).text, 'Нужна цена');
console.log('TRANSLATE copyable fallback');

// v5.6.4 长消息多段：每段一个 selectable-text，必须整条拼全（旧版只取
// 最后一个可译节点，只译出「город или район」）。链接电话原样保留。
const stolyarParts = [
  'Здравствуйте!',
  'Спасибо за обращение в компанию STOLYAR.KG.',
  'Мы занимаемся изготовлением и установкой дверей в Бишкеке.',
  'Чтобы сделать предварительный расчёт, отправьте пожалуйста:',
  '• фото проёма',
  '• размеры (ширина × высота)',
  '• город или район',
  'После этого мы рассчитаем стоимость и предложим варианты.',
  'Подробнее о нашей работе можно посмотреть на сайте: https://stolyar.kg',
  'Наш телефон: +996 550 622 788',
];
const stolyarRow = row(
  '<div class="copyable-text" data-pre-plain-text="[10:00] STOLYAR: ">' +
  stolyarParts.map((p) => `<span class="selectable-text"><span dir="ltr">${p}</span></span>`).join('<br>') +
  '</div>' + ui + '<span>10:00</span>');
const stolyarFound = extractText(stolyarRow);
assert.equal(stolyarFound.text, stolyarParts.join('\n'), 'STOLYAR 多段必须整条抽全');
assert.ok(stolyarFound.text.includes('https://stolyar.kg'), '链接保留');
assert.ok(stolyarFound.text.includes('+996 550 622 788'), '电话保留');
assert.equal(skipText(stolyarFound.text), false, '长消息应翻译');
console.log('TRANSLATE STOLYAR 长消息整条', stolyarFound.text.length, '字');

// 单容器 <br>+列表+链接结构也整条保留换行
const structured = row(
  '<div class="copyable-text"><span class="selectable-text"><span dir="ltr">' +
  'Здравствуйте!<br>Отправьте:<ul><li>фото проёма</li><li>город или район</li></ul>' +
  'Сайт: <a href="https://stolyar.kg">https://stolyar.kg</a><br>Тел: +996 550 622 788' +
  '</span></span></div>' + ui);
const structuredText = extractText(structured).text;
for (const part of ['Здравствуйте!', 'фото проёма', 'город или район', 'https://stolyar.kg', '+996 550 622 788']) {
  assert.ok(structuredText.includes(part), `structured 缺: ${part}`);
}
assert.ok(structuredText.includes('\n'), 'structured 保留换行');
console.log('TRANSLATE structured br/li/a 整条');

// 普通短句与吨位句不回归
assert.equal(extractText(row(msg('Сколько стоит дверь?'))).text, 'Сколько стоит дверь?');
const tonnage = extractText(row(msg('На это тонаж не позволяет')));
assert.equal(tonnage.text, 'На это тонаж не позволяет');
assert.equal(skipText(tonnage.text), false);
console.log('TRANSLATE 短句+吨位句');

console.log(`PASS extract DOM ${skipCases.length + mixed.length + 6} 组`);
