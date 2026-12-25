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

console.log(`PASS extract DOM ${skipCases.length + mixed.length + 3} 组`);
