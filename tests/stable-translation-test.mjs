import fs from 'node:fs'; import assert from 'node:assert/strict';
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
let n = 0; const pass = (m) => { n++; console.log('PASS', m); };

// 1 temperature 两处为 0（Groq + Gemini），无 0.2 残留
assert.match(bg, /temperature: 0,/);
assert.match(bg, /generationConfig: \{\s*\n\s*temperature: 0,/);
assert.doesNotMatch(bg, /temperature: 0\.2/);
pass('Groq/Gemini temperature 均为 0');

// 2 长久缓存键 + chrome.storage.local + 油猴 localStorage 兜底
assert.match(content, /dfyCacheV566/);
assert.match(content, /dfyVoiceCacheV566/);
assert.match(content, /chrome\.storage\.local\.get/);
assert.match(content, /chrome\.storage\.local\.set/);
assert.match(content, /localStorage\.getItem\(key\)/);
assert.match(content, /localStorage\.setItem\(key/);
pass('文字/语音长久缓存键与双存储兜底');

// 3 旧 sessionStorage 迁移来源保留
assert.match(content, /sessionStorage\.getItem\('dfyCacheV54'\)/);
assert.match(content, /sessionStorage\.getItem\('dfyVoiceCacheV565'\)/);
pass('旧 sessionStorage 缓存迁移读取保留');

// 4 translate 等长久缓存读回；刷新不再清旧译文
assert.match(content, /await dfyWaitCache\(\)/);
assert.doesNotMatch(content, /cache\.delete\(k\)/);
pass('翻译前等长久缓存、Key 变化不清旧译文');

// 抽取真实函数做行为模拟
function extractFn(name) {
  const s = content.indexOf('function ' + name + '('); assert(s > 0, name);
  let i = content.indexOf('{', s), d = 0;
  for (let j = i; j < content.length; j++) {
    if (content[j] === '{') d++;
    if (content[j] === '}') { d--; if (!d) return content.slice(s, j + 1); }
  }
}
function extractConst(name) {
  const s = content.indexOf('const ' + name + ' ='); assert(s > 0, name);
  const arrow = content.indexOf('=>', s);
  const brace = content.indexOf('{', arrow);
  const semi = content.indexOf(';\n', s);
  if (brace > 0 && (semi < 0 || brace < semi)) { // 箭头函数体：按大括号配平
    let d = 0;
    for (let j = brace; j < content.length; j++) {
      if (content[j] === '{') d++;
      if (content[j] === '}') { d--; if (!d) return content.slice(s, j + 2); }
    }
  }
  return content.slice(s, semi + 1);
}
const code = [
  extractConst('hashOf'), extractConst('strongHashOf'),
  extractFn('dfyTrimEntries'), extractConst('dfyCtxHashOf'), 'const dfyGlossaryHash = () => "";', extractConst('dfyCacheKeyOf'),
  extractFn('dfyLookupCache'), extractConst('dfyVoiceKeyOf'),
].join('\n');
const run = new Function('cache', 'persistCache',
  code + '; return { hashOf, strongHashOf, dfyTrimEntries, dfyCacheKeyOf, dfyLookupCache, dfyVoiceKeyOf };');

// 5 模拟：第一天译定 -> 长久存储 JSON 落盘 -> 关浏览器（新 Map）-> 隔天恢复命中同一译文
const sentence = 'В Китае у вас как угодно.';
const day1Cache = new Map();
const day1 = run(day1Cache, () => {});
const key = day1.dfyCacheKeyOf(sentence, 'auto', 'zh-CN', false);
assert.match(key, /^v566:auto>zh-CN:/);
day1Cache.set(key, '在中国，你们可以随意。');
const persisted = JSON.stringify(Object.fromEntries(day1Cache)); // chrome.storage.local 落盘形态
const day2Cache = new Map(Object.entries(JSON.parse(persisted))); // 重启后读回
const day2 = run(day2Cache, () => {});
assert.equal(day2.dfyLookupCache(sentence, 'auto', 'zh-CN', false), '在中国，你们可以随意。');
pass('隔天重启恢复长久缓存，同一句同一译文');

// 6 旧 v565 条目（llm/free 任一档）迁移命中，措辞延续并写入新键
for (const mode of ['llm', 'free']) {
  const c = new Map();
  const api = run(c, () => {});
  c.set('v565:' + mode + ':auto>zh-CN:' + api.hashOf(sentence), '旧措辞延续');
  assert.equal(api.dfyLookupCache(sentence, 'auto', 'zh-CN', false), '旧措辞延续');
  assert.equal(c.get(api.dfyCacheKeyOf(sentence, 'auto', 'zh-CN', false)), '旧措辞延续');
}
pass('旧 v565 llm/free 条目迁移延续措辞');

// 7 方向/voice 标记隔离：同文不同方向不串
{
  const c = new Map(); const api = run(c, () => {});
  c.set(api.dfyCacheKeyOf(sentence, 'auto', 'zh-CN', false), '中文译文');
  assert.equal(api.dfyLookupCache(sentence, 'zh-CN', 'ru', false), null);
  assert.equal(api.dfyLookupCache(sentence, 'auto', 'zh-CN', true), null);
}
pass('语种方向与 voice 标记隔离');

// 8 强哈希：不同句子不同键（含同长度）
{
  const api = run(new Map(), () => {});
  assert.notEqual(api.strongHashOf('Хорошо, пришлите каталог'), api.strongHashOf('Хорошо, пришлите каталог!'));
  assert.notEqual(api.strongHashOf('aaaa bbbb'), api.strongHashOf('bbbb aaaa'));
  assert.equal(api.strongHashOf(sentence), api.strongHashOf(sentence));
}
pass('强哈希稳定且区分不同句');

// 9 语音键：旧 sha|mid 迁移为纯 sha，同一音频不同消息命中
{
  const api = run(new Map(), () => {});
  assert.equal(api.dfyVoiceKeyOf('sha:abc123|mid:MSG1'), 'sha:abc123');
  assert.equal(api.dfyVoiceKeyOf('sha:abc123'), 'sha:abc123');
}
pass('语音旧键迁移为纯音频哈希键');

// 10 条数/体积上限裁剪保留最近
{
  const api = run(new Map(), () => {});
  const m = new Map(Array.from({ length: 1500 }, (_, i) => ['k' + i, 'v' + i]));
  const trimmed = api.dfyTrimEntries(m, 1000, 2500000);
  assert.equal(trimmed.length, 1000);
  assert.equal(trimmed[0][0], 'k500');
  const big = new Map(Array.from({ length: 100 }, (_, i) => ['k' + i, 'x'.repeat(50000)]));
  const t2 = api.dfyTrimEntries(big, 1000, 1500000);
  assert.ok(JSON.stringify(Object.fromEntries(t2)).length <= 1500000);
  assert.equal(t2[t2.length - 1][0], 'k99');
}
pass('缓存条数/体积双上限裁剪保留最近');

console.log('ALL PASS', n + '/10');
