import fs from 'node:fs';
import assert from 'node:assert/strict';
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const userjs = fs.readFileSync(new URL('../whatsapp-translate.user.js', import.meta.url), 'utf8');
// 纯函数：尾号/已保存文案/汇总计数
const start = content.indexOf('  const dfyKeyTails');
const end = content.indexOf('  let dfyLlmEnabled');
assert(start > 0 && end > start, 'key tail helpers not found');
eval(content.slice(start, end) + '\nglobalThis.__k = { dfyKeyTailOf, dfySavedKeyLabel, dfyKeySummaryText };');
const { dfyKeyTailOf, dfySavedKeyLabel, dfyKeySummaryText } = globalThis.__k;
assert.equal(dfyKeyTailOf('gsk_1234567890ab12'), 'ab12');
assert.equal(dfyKeyTailOf('  xyz9  '), 'xyz9');
assert.equal(dfyKeyTailOf(''), ''); assert.equal(dfyKeyTailOf(null), '');
assert.equal(dfySavedKeyLabel('ab12'), '已保存 ✓（尾号 ab12）');
assert.match(dfyKeySummaryText(true, false), /已保存 1\/2 个 Key：Groq ✓，Gemini 未填/);
assert.match(dfyKeySummaryText(true, true), /已保存 2\/2/);
assert.match(dfyKeySummaryText(false, false), /已保存 0\/2/);
console.log('PASS key tail/label/summary');
// 保存状态 UI 接线
for (const needle of ['data-dfy-llm-save','data-dfy-llm-input','data-dfy-llm-summary',
  "saveBtn.disabled = !hasNew", "'已保存 ✓'", "'保存新 Key'", '未保存。',
  'refreshKeyTails()', "dfyKeyTails[provider] = dfyKeyTailOf(val)",
  "dfyKeyTails[provider] = ''", 'chrome.runtime.lastError']) {
  assert(content.includes(needle), 'missing: ' + needle);
}
const settingsBlock = content.slice(content.indexOf('const makeLlmKeyCtl'), content.indexOf('const groqCtl'));
assert(!settingsBlock.includes('input.value = val'), 'must not echo full key into input');
console.log('PASS key status UI wiring');
// 玻璃：滑杆去掉、固定最满、厚度加强、无彩虹
assert(!content.includes('glassRange'), 'glass slider must be removed');
assert(!content.includes('玻璃通透感：往右更通透'), 'slider hint must be removed');
const gt = content.slice(content.indexOf('function glassTransparency()'), content.indexOf('function ensureToolbar'));
assert(gt.includes('return 100;'), 'glass fixed at max');
assert(content.includes("localStorage.setItem('dfyGlassTransparency', '100')"));
assert(content.includes('v5.5.1 玻璃厚度再加强'));
assert(content.includes('inset 0 -1px 0 rgba(190,215,245,.34)'), 'bottom transmission edge');
assert(!/rainbow|conic-gradient/.test(content.slice(content.indexOf('v5.5.1 玻璃厚度'), content.indexOf('v5.2 客户卡面板'))), 'no rainbow');
console.log('PASS glass fixed-max + thick');
// 版本同步 + user.js 同源
assert(content.includes("const DFY_VERSION = '5.5.1'"));
assert(userjs.includes('@version      5.5.1'));
assert.equal(userjs.split('\n').slice(11).join('\n'), content, 'user.js body must equal content.js');
console.log('PASS version + userscript sync');
