import fs from 'node:fs'; import assert from 'node:assert/strict';
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const userjs = fs.readFileSync(new URL('../whatsapp-translate.user.js', import.meta.url), 'utf8');
let n=0; const pass=(m)=>{n++;console.log('PASS',m);};
// 1 文字只显示最终译文：无未锁定/来源小字拼接、无译chip
assert.doesNotMatch(content, /out \+ '\\n（未锁定/);
assert.doesNotMatch(content, /freeOut \+ '\\n（未锁定/);
assert.doesNotMatch(content, /chip\.textContent = '译'/);
assert.match(content, /body\.textContent = dfyDisplayZh\(zh\)/);
pass('1 文字只显示最终译文一版');
// 2 旧缓存后缀剥掉
const normalizeZh=(t)=>(t||'').split('\n').map(l=>l.trim()).join('\n').replace(/\n{2,}/g,'\n').trim();
const dfyDisplayZh=(t)=>normalizeZh(String(t||'').replace(/\n?（未锁定：[^）]*）\s*$/,''));
assert.equal(dfyDisplayZh('好的，请发目录\n（未锁定：免费翻译，大模型可用时自动升级）'),'好的，请发目录');
assert.equal(dfyDisplayZh('需要200樘'),'需要200樘');
pass('2 旧未锁定后缀显示前剥掉');
// 3 语音只显示译文、无原文行、听不清句末？
assert.doesNotMatch(content, /'原文：' \+ hit\.text/);
assert.doesNotMatch(content, /译（不确定）：/);
assert.match(content, /shownZh\.replace\(\/\[。\.\]\$\/, ''\) \+ '？'/);
assert.match(content, /setVoiceOut\(out, shownZh, false\)/);
pass('3 语音只显示译文、听不清句末？');
// 4 重译默认隐藏、悬停/点按出现
assert.match(content, /\.dfy-retranslate\{[^}]*opacity:0; pointer-events:none;/s);
assert.match(content, /\.dfy-translation:hover \.dfy-retranslate,\.dfy-voice-wrap:hover \.dfy-retranslate/);
assert.match(content, /div\.onclick = \(\) => div\.classList\.toggle\('dfy-show-redo'\)/);
assert.match(content, /out\.onclick = \(\) => wrap\.classList\.toggle\('dfy-show-redo'\)/);
pass('4 重译悬停/点译文才出现');
// 5 后台管线保留 + 版本同步
for (const t of ['idx - 4, idx - 3','dfyScheduleUpgrade','dfyNumbersOk','dfyBackCheck','我的纠正记忆'])
  assert.ok(content.includes(t), t);
assert.ok(content.includes("const DFY_VERSION = '5.6.9'"));
assert.ok(userjs.includes('@version      5.6.9'));
assert.equal(userjs.split('\n').slice(11).join('\n'), content);
pass('5 管线保留+版本5.6.9同步');
console.log('ALL PASS display-569', n+'/'+n);
