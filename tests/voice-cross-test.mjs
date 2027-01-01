import fs from 'node:fs'; import assert from 'node:assert/strict';
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
const helper = fs.readFileSync(new URL('../helper/voice-helper.py', import.meta.url), 'utf8');
// extract pickCapture + fixAsrText
function extract(name){
  const s=content.indexOf('function '+name+'('); assert(s>0,name);
  let i=content.indexOf('{',s),d=0;
  for(let j=i;j<content.length;j++){ if(content[j]==='{')d++; if(content[j]==='}'){d--; if(!d) return content.slice(s,j+1);} }
}
(0,eval)(extract('pickCapture')+';globalThis.pickCapture=pickCapture;'); (0,eval)(extract('fixAsrText')+';globalThis.fixAsrText=fixAsrText;'); const {pickCapture,fixAsrText}=globalThis;
// 1 串话复现: 第一条2s已播, 第二条4s点击后只有第二条lastPlay刷新
const clickAt=10000;
const caps=[{id:1,time:8000,lastPlay:9000,duration:2},{id:2,time:8500,lastPlay:10100,duration:4}];
const before=new Map([[1,9000],[2,0]]);
assert.equal(pickCapture(caps,4,clickAt,new Set(),before).id,2);
console.log('PASS 第二条不拿第一条');
// 2 旧捕获未被本次点击播放 -> 不拿(宁可失败)
assert.equal(pickCapture([{id:1,time:8000,lastPlay:9000,duration:2}],2,clickAt,new Set(),new Map([[1,9000]])),null);
console.log('PASS 旧捕获不冒充');
// 3 时长对不上拒绝(2s气泡不拿4s音频, 容差0.9)
assert.equal(pickCapture([{id:2,time:10100,lastPlay:10100,duration:4}],2,clickAt,new Set(),new Map()),null);
console.log('PASS 时长对不上拒绝');
// 4 新建捕获可拿
assert.equal(pickCapture([{id:3,time:10100,lastPlay:0,duration:2}],2,clickAt,new Set(),new Map()).id,3);
console.log('PASS 新建捕获');
// 5 ASR纠错: 截图长语音
const fixed=fixAsrText('Мы будем продавать большинку количества. Когда в большом количестве будет украдить кодидовой чеки.','ru');
assert.match(fixed,/большинство/); assert.doesNotMatch(fixed,/большинку|кодидовой/);
console.log('PASS ASR同音纠错',fixed);
// 6 正常句不改坏
assert.equal(fixAsrText('Хорошо, пришлите каталог','ru'),'Хорошо, пришлите каталог');
// 7 缓存双键+旧缓存作废
assert.match(content,/const key = sha \? 'sha:' \+ sha : null;/); // v5.6.6 键只认音频哈希
assert.match(content,/removeItem\('dfyVoiceCacheV331'\)/);
assert.match(content,/dfyVoiceCacheV566/); assert.match(content,/dfyVoiceCacheV565/); // 旧缓存迁移来源保留
// 8 不确定标示 + LLM ASR提示 + helper beam5/uncertain
assert.doesNotMatch(content,/原文（听不清|译（不确定）/); assert.match(content,/dfyDisplayZh\(hit\.displayZh/);
assert.match(bg,/speech-recognition transcript/); assert.match(bg,/听不清/);
assert.match(helper,/beam_size=5/); assert.match(helper,/"uncertain": uncertain/);
assert.match(helper,/VERSION \+ ":" \+ MODEL_NAME|":" \+ VERSION/);
console.log('PASS 缓存/不确定/beam5');
console.log('ALL PASS');
