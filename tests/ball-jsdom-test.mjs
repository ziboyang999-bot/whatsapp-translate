import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let JSDOM;
for (const candidate of [process.env.JSDOM_PATH, '/tmp/dfy-test-deps/node_modules/jsdom', 'jsdom']) {
  if (!candidate) continue;
  try { ({ JSDOM } = require(candidate)); break; } catch (e) { /* try next */ }
}
if (!JSDOM) { console.log('SKIP jsdom 未安装'); process.exit(0); }
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url),'utf8');
const block = content.slice(content.indexOf('  // ---------- v5.6.3 悬浮球拖动'), content.indexOf('  // ---------- 4) 常用话术库'));
const dom = new JSDOM('<!DOCTYPE html><body><div id="main"><footer><div contenteditable="true" data-tab="10"></div></footer></div></body>', {url:'https://web.whatsapp.com/', pretendToBeVisual:true});
const { window } = dom; const { document } = window;
Object.defineProperty(window,'innerWidth',{value:1280}); Object.defineProperty(window,'innerHeight',{value:800});
const store=new Map();
window.localStorage.setItem('x','1');
globalThis.window=window; globalThis.document=document; globalThis.localStorage=window.localStorage; globalThis.chrome=undefined;
const footer=document.querySelector('footer');
footer.getBoundingClientRect=()=>({left:400,top:720,bottom:780,width:800,height:60,right:1200});
globalThis.__stubs={getFooter:()=>footer,themeOf:()=>'dark',refreshGlass:()=>{},
 togglePhrasePanel:()=>{},togglePiPanel:()=>{},toggleCustomerPanel:()=>{},
 positionPhrasePanel:()=>{},positionPiPanel:()=>{},positionCustomerPanel:()=>{}};
const stubDecl=Object.keys(globalThis.__stubs).map(k=>`const ${k}=globalThis.__stubs.${k};`).join('\n');
eval(stubDecl+'\n'+block+`\nglobalThis.__ball={positionToolbar,attachBallDrag,getPos:()=>dfyBallPos,setPos:v=>{dfyBallPos=v},resetSuppress:()=>{dfySuppressBallClickUntil=0}};`);
const B=globalThis.__ball;
// 真 DOM: bar > button.dfy-min (与 ensureToolbar 同结构)
const bar=document.createElement('div'); bar.id='dfy-toolbar';
const btn=document.createElement('button'); btn.className='dfy-min'; btn.textContent='–';
bar.appendChild(btn); document.body.appendChild(bar);
Object.defineProperty(bar,'offsetWidth',{get:()=>bar.classList.contains('dfy-collapsed')?40:760});
Object.defineProperty(bar,'offsetHeight',{get:()=>40});
bar.getBoundingClientRect=()=>{const left=parseFloat(bar.style.left)||408;
 const top=bar.style.top?parseFloat(bar.style.top):800-(parseFloat(bar.style.bottom)||84)-40;
 return {left,top,width:bar.offsetWidth,height:40,bottom:top+40,right:left+bar.offsetWidth};};
const setCollapsed=(c)=>{bar.classList.toggle('dfy-collapsed',c);btn.textContent=c?'译':'–';B.positionToolbar(bar);};
btn.onclick=()=>setCollapsed(!bar.classList.contains('dfy-collapsed'));
B.attachBallDrag(bar,()=>setCollapsed(false));
const pe=(type,x,y,id=1)=>new window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});
function tap(x,y,id=1,clickTarget=btn){
  btn.dispatchEvent(Object.assign(pe('pointerdown',x,y),{pointerId:id}));
  window.dispatchEvent(Object.assign(pe('pointerup',x,y),{pointerId:id}));
  clickTarget.dispatchEvent(pe('click',x,y)); // 真机 click 可能改发到 bar
}
// 收起 -> 点球展开(固定位) -> 收起
B.positionToolbar(bar); assert.equal(bar.style.left,'408px'); assert.equal(bar.style.bottom,'84px');
setCollapsed(true); assert.equal(btn.textContent,'译');
tap(428,696,1,bar); // click 改发外框模拟 v5.6.2 真机
assert.equal(bar.classList.contains('dfy-collapsed'),false,'tap expands despite click retarget');
assert.equal(bar.style.left,'408px'); assert.equal(bar.style.bottom,'84px'); assert.equal(bar.style.top,'');
setCollapsed(true);
// 拖球 -> 不展开 -> 点球展开回固定位 -> 收起回球位
B.resetSuppress();
btn.dispatchEvent(Object.assign(pe('pointerdown',428,696),{pointerId:2}));
window.dispatchEvent(Object.assign(pe('pointermove',900,300),{pointerId:2}));
window.dispatchEvent(Object.assign(pe('pointerup',900,300),{pointerId:2}));
btn.dispatchEvent(pe('click',900,300));
assert.equal(bar.classList.contains('dfy-collapsed'),true,'drag no expand');
assert.equal(bar.style.left,'880px'); assert.equal(bar.style.top,'280px');
B.resetSuppress(); tap(900,300,3,btn);
assert.equal(bar.classList.contains('dfy-collapsed'),false);
assert.equal(bar.style.left,'408px'); assert.equal(bar.style.bottom,'84px');
setCollapsed(true);
assert.equal(bar.style.left,'880px'); assert.equal(bar.style.top,'280px');
// 键盘 click(无 pointer)也能展开/收起
B.resetSuppress(); btn.dispatchEvent(pe('click',900,300));
assert.equal(bar.classList.contains('dfy-collapsed'),false,'keyboard click expands');
btn.dispatchEvent(pe('click',700,700));
assert.equal(bar.classList.contains('dfy-collapsed'),true,'click collapses');
assert.equal(bar.style.left,'880px');
console.log('ALL PASS jsdom 真DOM链路 v5.6.5');
