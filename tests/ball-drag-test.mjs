import fs from 'node:fs';
import assert from 'node:assert/strict';

// v5.6.2 悬浮球拖动：阈值防误触 / 位置记忆 / 边界夹回 / 展开跟随球
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const userjs = fs.readFileSync(new URL('../whatsapp-translate.user.js', import.meta.url), 'utf8');
const start = content.indexOf('  // ---------- v5.6.2 悬浮球拖动');
const end = content.indexOf('  // ---------- 4) 常用话术库');
assert(start > 0 && end > start, 'ball drag block not found');
const block = content.slice(start, end);

// ---- 假环境 ----
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
globalThis.chrome = undefined; // 走 localStorage 兜底（扩展版走 chrome.storage.local）
globalThis.window = { innerWidth: 1280, innerHeight: 800 };
const footerEl = { getBoundingClientRect: () => ({
  left: 400, top: globalThis.window.innerHeight - 80,
  bottom: globalThis.window.innerHeight - 20, width: 800 }) };
globalThis.__stubs = {
  getFooter: () => footerEl,
  themeOf: () => 'dark',
  refreshGlass: () => {},
  togglePhrasePanel: () => {}, togglePiPanel: () => {}, toggleCustomerPanel: () => {},
  positionPhrasePanel: () => {}, positionPiPanel: () => {}, positionCustomerPanel: () => {},
};
const stubDecl = Object.keys(globalThis.__stubs)
  .map((k) => `const ${k} = globalThis.__stubs.${k};`).join('\n');
// eslint-disable-next-line no-eval
eval(stubDecl + '\n' + block + `
globalThis.__ball = { dfyClampBallPos, dfyBallDragMoved, dfyExpandedPos,
  dfySaveBallPos, dfyLoadBallPos, positionToolbar, attachBallDrag,
  getPos: () => dfyBallPos, setPos: (v) => { dfyBallPos = v; },
  resetLoaded: () => { dfyBallPosLoaded = false; } };`);
const B = globalThis.__ball;

// 1. 边界夹回：球不能跑出屏幕
assert.deepEqual(B.dfyClampBallPos({ x: 5000, y: -50 }, 1280, 800, 40, 40), { x: 1236, y: 4 });
assert.deepEqual(B.dfyClampBallPos({ x: 100, y: 200 }, 1280, 800, 40, 40), { x: 100, y: 200 });
assert.deepEqual(B.dfyClampBallPos(null, 1280, 800, 40, 40), { x: 4, y: 4 });
console.log('PASS 边界夹回');

// 2. 拖动阈值：小移动算点击，大移动算拖动
assert.equal(B.dfyBallDragMoved(2, 2), false);
assert.equal(B.dfyBallDragMoved(5, 0), false);
assert.equal(B.dfyBallDragMoved(6, 0), true);
assert.equal(B.dfyBallDragMoved(0, -30), true);
console.log('PASS 拖动阈值');

// 3. 展开跟随球且不出屏幕：球在右下角时工具栏向左/向上展开
assert.deepEqual(B.dfyExpandedPos({ x: 1236, y: 756 }, 760, 40, 1280, 800), { x: 516, y: 756 });
assert.deepEqual(B.dfyExpandedPos({ x: 100, y: 100 }, 760, 40, 1280, 800), { x: 100, y: 100 });
console.log('PASS 展开跟随球');

// ---- 假工具栏（收起=球）----
function fakeBar(collapsed) {
  const listeners = {};
  const classes = new Set(collapsed ? ['dfy-collapsed'] : []);
  return {
    style: {}, dataset: {},
    offsetWidth: collapsed ? 40 : 760, offsetHeight: 40,
    classList: {
      contains: (c) => classes.has(c),
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => { force ? classes.add(c) : classes.delete(c); return classes.has(c); },
    },
    getBoundingClientRect() {
      return { left: parseFloat(this.style.left) || 408, top: parseFloat(this.style.top) || 676,
        width: this.offsetWidth, height: 40, bottom: (parseFloat(this.style.top) || 676) + 40 };
    },
    addEventListener(type, fn, capture) { (listeners[type] ||= []).push({ fn, capture: !!capture }); },
    setPointerCapture() {},
    fire(type, ev) {
      let stopped = false;
      ev.preventDefault = () => { ev.defaultPrevented = true; };
      ev.stopPropagation = () => { stopped = true; };
      for (const l of (listeners[type] || []).filter((x) => x.capture)) l.fn(ev);
      if (!stopped) for (const l of (listeners[type] || []).filter((x) => !x.capture)) l.fn(ev);
      return ev;
    },
  };
}

// 4. 拖动：移动超阈值后球跟手、松手存位置、随后的 click 被吞（不误触展开）
B.setPos(null);
let bar = fakeBar(true);
bar.style.left = '408px'; bar.style.top = '676px';
B.attachBallDrag(bar);
bar.fire('pointerdown', { pointerId: 1, button: 0, clientX: 428, clientY: 696 });
bar.fire('pointermove', { pointerId: 1, clientX: 430, clientY: 698 }); // 2px，未超阈值
assert.equal(bar.classList.contains('dfy-dragging'), false);
bar.fire('pointermove', { pointerId: 1, clientX: 900, clientY: 300 }); // 大拖
assert.equal(bar.classList.contains('dfy-dragging'), true);
assert.equal(bar.style.left, '880px'); assert.equal(bar.style.top, '280px');
bar.fire('pointerup', { pointerId: 1, clientX: 900, clientY: 300 });
assert.equal(bar.classList.contains('dfy-dragging'), false);
assert.deepEqual(B.getPos(), { x: 880, y: 280 });
assert.deepEqual(JSON.parse(store.get('dfyBallPosV1')), { x: 880, y: 280 }); // 已存
const clickAfterDrag = bar.fire('click', {});
assert.equal(clickAfterDrag.defaultPrevented, true, 'drag click must be suppressed');
console.log('PASS 拖动跟手+存位置+松手不误触');

// 5. 短按：不移动松手，click 不被吞（正常展开）
bar = fakeBar(true);
bar.style.left = '880px'; bar.style.top = '280px';
B.attachBallDrag(bar);
bar.fire('pointerdown', { pointerId: 2, button: 0, clientX: 900, clientY: 300 });
bar.fire('pointermove', { pointerId: 2, clientX: 901, clientY: 301 });
bar.fire('pointerup', { pointerId: 2, clientX: 901, clientY: 301 });
// 等抑制窗口过期后点击（短按本身不设抑制，这里直接验未被吞需避开上一步的 400ms 窗口）
await new Promise((r) => setTimeout(r, 450));
const clickTap = bar.fire('click', {});
assert.notEqual(clickTap.defaultPrevented, true, 'tap click must pass through');
console.log('PASS 短按点击展开不被吞');

// 6. 触摸拖动（pointerType touch、无 button）+ 拖出屏幕夹回
bar = fakeBar(true);
bar.style.left = '880px'; bar.style.top = '280px';
B.attachBallDrag(bar);
bar.fire('pointerdown', { pointerId: 3, pointerType: 'touch', clientX: 900, clientY: 300 });
bar.fire('pointermove', { pointerId: 3, pointerType: 'touch', clientX: 5000, clientY: -500, cancelable: true });
assert.equal(bar.style.left, '1236px'); assert.equal(bar.style.top, '4px');
bar.fire('pointerup', { pointerId: 3, pointerType: 'touch', clientX: 5000, clientY: -500 });
assert.deepEqual(B.getPos(), { x: 1236, y: 4 });
console.log('PASS 触摸拖动+夹回');

// 7. 位置记忆：重开（重新 load）读回上次位置
B.setPos(null); B.resetLoaded();
await new Promise((r) => B.dfyLoadBallPos(r));
assert.deepEqual(B.getPos(), { x: 1236, y: 4 });
console.log('PASS 位置记忆读回');

// 8. 窗口变小：positionToolbar 把球夹回可见区并更新记忆
globalThis.window.innerWidth = 800; globalThis.window.innerHeight = 500;
B.setPos({ x: 1236, y: 756 });
bar = fakeBar(true);
B.positionToolbar(bar);
assert.equal(bar.style.left, '756px'); assert.equal(bar.style.top, '456px');
assert.deepEqual(JSON.parse(store.get('dfyBallPosV1')), { x: 756, y: 456 });
console.log('PASS 窗口变小夹回');

// 9. 展开跟随：球在右下，展开后工具栏贴球且不出屏幕；球靠上菜单向下开
globalThis.window.innerWidth = 1280; globalThis.window.innerHeight = 800;
B.setPos({ x: 1236, y: 756 });
bar = fakeBar(false);
B.positionToolbar(bar);
assert.equal(bar.style.left, '516px'); assert.equal(bar.style.top, '756px');
assert.equal(bar.classList.contains('dfy-open-down'), false);
B.setPos({ x: 100, y: 20 });
bar = fakeBar(false);
B.positionToolbar(bar);
assert.equal(bar.style.left, '100px'); assert.equal(bar.style.top, '20px');
assert.equal(bar.classList.contains('dfy-open-down'), true);
console.log('PASS 展开跟随+靠上向下开菜单');

// 10. 没拖过：默认锚输入框上方（原行为不变）
B.setPos(null);
bar = fakeBar(false);
B.positionToolbar(bar);
assert.equal(bar.style.left, '408px');
assert.equal(bar.style.bottom, '84px'); // 800-720+4
assert.ok(!bar.style.top, 'default anchor must not set top');
console.log('PASS 没拖过默认位置不变');

// 11. 收起只剩球 + CSS/接线审查
for (const needle of ['dfy-collapsed', 'touch-action:none', 'cursor:grab',
  'attachBallDrag(bar)', 'dfyLoadBallPos(() => positionToolbar(bar))',
  "btnMin.title = collapsed ? '拖动移动，点按展开翻译栏'",
  'dfy-open-down .dfy-lang-menu', 'dfy-open-down .dfy-settings-pop']) {
  assert(content.includes(needle), 'missing: ' + needle);
}
assert(content.includes("const DFY_VERSION = '5.6.2'"));
assert(userjs.includes('@version      5.6.2'));
assert.equal(userjs.split('\n').slice(11).join('\n'), content, 'user.js body must equal content.js');
console.log('PASS CSS/接线/版本同步');
console.log('ALL PASS ball-drag v5.6.2');
