import fs from 'node:fs';
import assert from 'node:assert/strict';
const content = fs.readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8');
const bg = fs.readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
const userjs = fs.readFileSync(new URL('../whatsapp-translate.user.js', import.meta.url), 'utf8');
// 纯函数
const start = content.indexOf('  function dfyVoiceErrorText');
const end = content.indexOf('  const DFY_ICON_MIC');
assert(start > 0 && end > start);
eval(content.slice(start, end) + '\nglobalThis.__v={dfyVoiceErrorText,dfyVoiceJoin,dfyPickRecorderMime};');
const { dfyVoiceErrorText, dfyVoiceJoin, dfyPickRecorderMime } = globalThis.__v;
assert.match(dfyVoiceErrorText('not-allowed'), /麦克风权限/);
assert.match(dfyVoiceErrorText('no-speech'), /没听清/);
assert.match(dfyVoiceErrorText('unsupported'), /继续打字/);
assert.equal(dfyVoiceJoin('', '您好，多少钱？'), '您好，多少钱？');
assert.equal(dfyVoiceJoin('您好', '需要100樘。'), '您好，需要100樘。');
assert.equal(dfyVoiceJoin('您好。', '需要100樘'), '您好。需要100樘');
assert.equal(dfyPickRecorderMime(m => m === 'audio/mp4'), 'audio/mp4');
assert.equal(dfyPickRecorderMime(() => false), '');
console.log('PASS voice pure helpers');
// 接线：按钮/录音/回退/不自动发
for (const n of ['dfy-mic-btn','dfyStartGroqVoice','dfyStartWebSpeech','SpeechRecognition',
  "rec.lang = 'zh-CN'",'getUserMedia','MediaRecorder',"'dfy-groq-transcribe'",
  'bar.append(langWrap, btnGo, btnMic','pointerdown','pointerup','dfy-recording',
  '点「中文→译文」译成']) assert(content.includes(n), 'missing '+n);
assert(!/btnMic[^;]*click\(\)[^;]*send/i.test(content), 'mic must not auto-send');
console.log('PASS voice UI wiring');
// background Whisper：mock chrome+fetch 实跑
let fetchCall = null;
globalThis.chrome = {
  storage: { local: { get: async () => ({ dfyGroqKeyV1: 'test-key-not-real' }),
    set: async () => {}, remove: async () => {} }, onChanged: { addListener: () => {} } },
  runtime: { onMessage: { addListener: () => {} }, onInstalled: { addListener: () => {} } },
  scripting: {}, tabs: { query: async () => [] },
};
globalThis.fetch = async (url, opts) => {
  fetchCall = { url, opts };
  return { ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ text: '您好，这款门多少钱一樘？' }) };
};
eval(bg + '\nglobalThis.__bg={dfyGroqTranscribe,DFY_WHISPER_MODEL};');
const audio = Buffer.alloc(3000, 7).toString('base64');
const r = await globalThis.__bg.dfyGroqTranscribe({ audioBase64: audio, contentType: 'audio/webm;codecs=opus' });
assert.equal(r.ok, true); assert.equal(r.text, '您好，这款门多少钱一樘？');
assert.equal(globalThis.__bg.DFY_WHISPER_MODEL, 'whisper-large-v3-turbo');
assert.match(fetchCall.url, /api\.groq\.com\/openai\/v1\/audio\/transcriptions/);
assert.equal(fetchCall.opts.headers.Authorization, 'Bearer test-key-not-real');
assert.equal(fetchCall.opts.body.get('model'), 'whisper-large-v3-turbo');
assert.equal(fetchCall.opts.body.get('language'), 'zh');
assert.match(fetchCall.opts.body.get('prompt'), /保留标点/);
assert(fetchCall.opts.body.get('file'), 'audio file part');
// 无 Key 回退信号
globalThis.chrome.storage.local.get = async () => ({});
const r2 = await globalThis.__bg.dfyGroqTranscribe({ audioBase64: audio, contentType: 'audio/webm' });
assert.deepEqual([r2.ok, r2.error], [false, 'no-key']);
console.log('PASS groq whisper background mock');
// 版本同步
assert(content.includes("const DFY_VERSION = '5.6.4'"));
assert(userjs.includes('@version      5.6.4'));
assert.equal(userjs.split('\n').slice(11).join('\n'), content);
assert(bg.includes('v5.6.4'));
console.log('PASS version + userscript sync');
