import fs from 'node:fs';
import assert from 'node:assert/strict';

// v5.6.3 修悬浮球打不开：短按松手直接展开（不依赖 click 到达按钮）、
// 拖动松手不误触、展开回固定位、收起回球位。
// v5.6.2 bug 根因：bar.setPointerCapture 把 click target 改到外框，
// btnMin.onclick 收不到；jsdom 无此行为，旧测试测不出来。
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const userjs = fs.readFileSync(new URL('../whatsapp-translate.user.js', import.meta.url), 'utf8');
const start = content.indexOf('  // ---------- v5.6.3 悬浮球拖动');
const end = content.indexOf('  // ---------- 4) 常用话术库');
assert(start > 0 && end > start, 'ball drag block not found');
const block = content.slice(start, end);
assert(!content.includes('bar.setPointerCapture'), 'must not capture pointer on bar (click retarget bug)');

// ---- 假环境 ----
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
};
globalThis.chrome = undefined;
const winListeners = {};
globalThis.window = {
  innerWidth: 1280, innerHeight: 800,
  addEventListener(type, fn, capture) { (winListeners[type] ||= []).push({ fn, capture: !!capture }); },
  removeEventListener(type, fn, capture) {
    winListeners[type] = (winListeners[type] || []).filter((l) => !(l.fn === fn && l.capture === !!capture));
  },
  fire(type, ev) {
    ev.preventDefault = ev.preventDefault || (() => { ev.defaultPrevented = true; });
    for (const l of [...(winListeners[type] || [])]) l.fn(ev);
    return ev;
  },
};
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
globalThis.__ball = { dfyClampBallPos, dfyBallDragMoved,
  dfySaveBallPos, dfyLoadBallPos, positionToolbar, attachBallDrag,
  getPos: () => dfyBallPos, setPos: (v) => { dfyBallPos = v; },
  resetLoaded: () => { dfyBallPosLoaded = false; },
  resetSuppress: () => { dfySuppressBallClickUntil = 0; } };`);
const B = globalThis.__ball;
const W = globalThis.window;

// 假工具栏 + 模拟 ensureToolbar 的 setCollapsed
function fakeBar() {
  const listeners = {};
  const classes = new Set();
  const bar = {
    style: {}, dataset: {}, offsetWidth: 760, offsetHeight: 40,
    classList: {
      contains: (c) => classes.has(c),
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => { (force === undefined ? !classes.has(c) : force) ? classes.add(c) : classes.delete(c); return classes.has(c); },
    },
    getBoundingClientRect() {
      const left = parseFloat(this.style.left) || 408;
      const top = this.style.top ? parseFloat(this.style.top)
        : W.innerHeight - (parseFloat(this.style.bottom) || 84) - 40;
      return { left, top, width: this.offsetWidth, height: 40, bottom: top + 40 };
    },
    addEventListener(type, fn, capture) { (listeners[type] ||= []).push({ fn, capture: !!capture }); },
    fire(type, ev = {}) {
      let stopped = false;
      ev.preventDefault = () => { ev.defaultPrevented = true; };
      ev.stopPropagation = () => { stopped = true; };
      for (const l of (listeners[type] || []).filter((x) => x.capture)) l.fn(ev);
      if (!stopped) for (const l of (listeners[type] || []).filter((x) => !x.capture)) l.fn(ev);
      return ev;
    },
  };
  bar.setCollapsed = (collapsed) => {
    bar.classList.toggle('dfy-collapsed', collapsed);
    bar.offsetWidth = collapsed ? 40 : 760;
    B.positionToolbar(bar);
  };
  // 模拟 btnMin.onclick（键盘 click 走这条；鼠标短按的 click 应被吞）
  bar.btnMinClick = () => bar.setCollapsed(!bar.classList.contains('dfy-collapsed'));
  B.attachBallDrag(bar, () => bar.setCollapsed(false));
  return bar;
}
const tap = (bar, x, y, id = 1) => {
  bar.fire('pointerdown', { pointerId: id, button: 0, clientX: x, clientY: y });
  W.fire('pointerup', { pointerId: id, clientX: x, clientY: y });
  // 真机随后的 click：即使 target 被改发到外框/到达按钮，都不能二次切换
  const click = bar.fire('click', {});
  if (!click.defaultPrevented) bar.btnMinClick();
  return click;
};

// 1. 边界夹回 + 阈值
assert.deepEqual(B.dfyClampBallPos({ x: 5000, y: -50 }, 1280, 800, 40, 40), { x: 1236, y: 4 });
assert.equal(B.dfyBallDragMoved(5, 0), false);
assert.equal(B.dfyBallDragMoved(6, 0), true);
console.log('PASS 边界夹回+阈值');

// 2. 整条链路：收起(默认位) -> 点球展开(固定位) -> 收起回球位
B.setPos(null); B.resetSuppress();
let bar = fakeBar();
B.positionToolbar(bar);
assert.equal(bar.style.left, '408px'); assert.equal(bar.style.bottom, '84px');
bar.setCollapsed(true);
assert.equal(bar.classList.contains('dfy-collapsed'), true);
let click = tap(bar, 428, 696);
assert.equal(click.defaultPrevented, true, 'tap click must be swallowed (no double toggle)');
assert.equal(bar.classList.contains('dfy-collapsed'), false, 'tap must expand');
assert.equal(bar.style.left, '408px'); assert.equal(bar.style.bottom, '84px');
assert.ok(!bar.style.top, 'expanded at fixed anchor, no top');
bar.setCollapsed(true);
console.log('PASS 收起->点球展开固定位->收起');

// 3. 拖球 -> 松手不展开、click 被吞、位置记住；再点球展开回固定位；收起回新球位
B.resetSuppress();
bar.fire('pointerdown', { pointerId: 2, button: 0, clientX: 428, clientY: 696 });
W.fire('pointermove', { pointerId: 2, clientX: 900, clientY: 300, cancelable: true });
assert.equal(bar.classList.contains('dfy-dragging'), true);
assert.equal(bar.style.left, '880px'); assert.equal(bar.style.top, '280px');
W.fire('pointerup', { pointerId: 2, clientX: 900, clientY: 300 });
assert.equal(bar.classList.contains('dfy-collapsed'), true, 'drag release must not expand');
click = bar.fire('click', {});
assert.equal(click.defaultPrevented, true, 'drag click suppressed');
assert.deepEqual(B.getPos(), { x: 880, y: 280 });
assert.deepEqual(JSON.parse(store.get('dfyBallPosV1')), { x: 880, y: 280 });
B.resetSuppress();
tap(bar, 900, 300, 3);
assert.equal(bar.classList.contains('dfy-collapsed'), false, 'tap after drag must expand');
assert.equal(bar.style.left, '408px', 'expanded back to fixed left, not ball pos');
assert.equal(bar.style.bottom, '84px'); assert.ok(!bar.style.top);
bar.setCollapsed(true);
assert.equal(bar.style.left, '880px'); assert.equal(bar.style.top, '280px');
assert.equal(bar.style.bottom, 'auto');
console.log('PASS 拖球不误触+展开回固定位+收起回球位');

// 4. 球在屏幕顶部/右下角，展开也回固定位（不跟随、不出屏幕）
for (const pos of [{ x: 100, y: 4 }, { x: 1236, y: 756 }]) {
  B.setPos(pos); B.resetSuppress();
  bar = fakeBar(); bar.setCollapsed(true);
  assert.equal(bar.style.left, pos.x + 'px'); assert.equal(bar.style.top, pos.y + 'px');
  tap(bar, pos.x + 20, pos.y + 20, 4);
  assert.equal(bar.classList.contains('dfy-collapsed'), false);
  assert.equal(bar.style.left, '408px'); assert.equal(bar.style.bottom, '84px');
  assert.equal(bar.classList.contains('dfy-open-down'), false);
}
console.log('PASS 球在任意位置展开都回固定位');

// 5. 触摸短按展开；触摸拖动夹回不展开；pointercancel 不展开
B.setPos({ x: 880, y: 280 }); B.resetSuppress();
bar = fakeBar(); bar.setCollapsed(true);
bar.fire('pointerdown', { pointerId: 5, pointerType: 'touch', clientX: 900, clientY: 300 });
W.fire('pointerup', { pointerId: 5, pointerType: 'touch', clientX: 900, clientY: 300 });
assert.equal(bar.classList.contains('dfy-collapsed'), false, 'touch tap expands');
bar.setCollapsed(true); B.resetSuppress();
bar.fire('pointerdown', { pointerId: 6, pointerType: 'touch', clientX: 900, clientY: 300 });
W.fire('pointermove', { pointerId: 6, pointerType: 'touch', clientX: 5000, clientY: -500, cancelable: true });
W.fire('pointerup', { pointerId: 6, pointerType: 'touch', clientX: 5000, clientY: -500 });
assert.equal(bar.style.left, '1236px'); assert.equal(bar.style.top, '4px');
assert.equal(bar.classList.contains('dfy-collapsed'), true);
B.resetSuppress();
bar.fire('pointerdown', { pointerId: 7, button: 0, clientX: 1256, clientY: 24 });
W.fire('pointercancel', { pointerId: 7, clientX: 1256, clientY: 24 });
assert.equal(bar.classList.contains('dfy-collapsed'), true, 'cancel must not expand');
// cancel 后监听已清理：再短按仍能展开
B.resetSuppress();
tap(bar, 1256, 24, 8);
assert.equal(bar.classList.contains('dfy-collapsed'), false);
console.log('PASS 触摸短按/拖动/cancel');

// 6. 微小移动(≤5px)算短按展开；右键不触发
B.setPos({ x: 880, y: 280 }); B.resetSuppress();
bar = fakeBar(); bar.setCollapsed(true);
bar.fire('pointerdown', { pointerId: 9, button: 2, clientX: 900, clientY: 300 });
W.fire('pointerup', { pointerId: 9, button: 2, clientX: 900, clientY: 300 });
assert.equal(bar.classList.contains('dfy-collapsed'), true, 'right button ignored');
bar.fire('pointerdown', { pointerId: 10, button: 0, clientX: 900, clientY: 300 });
W.fire('pointermove', { pointerId: 10, clientX: 903, clientY: 302, cancelable: true });
W.fire('pointerup', { pointerId: 10, clientX: 903, clientY: 302 });
assert.equal(bar.classList.contains('dfy-collapsed'), false, 'tiny move still tap-expands');
console.log('PASS 微小移动展开+右键忽略');

// 7. 位置记忆读回 + 窗口变小夹回（收起态）
B.setPos(null); B.resetLoaded();
await new Promise((r) => B.dfyLoadBallPos(r));
assert.deepEqual(B.getPos(), { x: 1236, y: 4 });
W.innerWidth = 800; W.innerHeight = 500;
B.setPos({ x: 1236, y: 456 });
bar = fakeBar(); bar.setCollapsed(true);
assert.equal(bar.style.left, '756px'); assert.equal(bar.style.top, '456px');
W.innerWidth = 1280; W.innerHeight = 800;
console.log('PASS 位置记忆+窗口变小夹回');

// 8. 接线/版本同步审查
for (const needle of ['attachBallDrag(bar, () => setCollapsed(false))',
  'window.addEventListener(\'pointermove\', onMove, true)',
  'onTap(); // 短按必展开',
  "btnMin.title = collapsed ? '拖动移动，点按展开翻译栏'"]) {
  assert(content.includes(needle), 'missing: ' + needle);
}
assert(content.includes("const DFY_VERSION = '5.6.3'"));
assert(userjs.includes('@version      5.6.3'));
assert.equal(userjs.split('\n').slice(11).join('\n'), content, 'user.js body must equal content.js');
console.log('PASS 接线/版本同步');
console.log('ALL PASS ball-drag v5.6.3');
