// WhatsApp 翻译助手 background service worker v5.6.9
// v5.6.9 只简化显示（content 侧），后台准确度管线全保留不动。
// v5.6.8 七项整合改善：上下文加深到同聊天最近约6条；个人纠正记忆
// （设置里「原文=固定译法」存本机，优先于内置术语）；语音转写门业词提示
// +同音错词扩充、低置信不锁定；俚语缩写混语表+人名地名不乱译；数字/单位/
// 货币/日期译后二次核对，不一致重译一次仍不一致未锁定；免费链路译文未锁定，
// 大模型可用后自动升级替换（上限+冷却防烧额度）；每条译文旁小「重译」按钮。
// v5.6.7 准确度组合（替代双模型投票，杨总定哪个好用用哪个）：
// 1) 带上下文：入站翻译附同聊天前后各1-2条原文帮理解病句省略，只译当前句，
//    上下文只发给用户已配置的 Groq/Gemini，免费链路不带（防泄露扩散）；
// 2) 门业术语表注入提示词固定译法；3) 难句升级：更长思考+内部两遍
//    （先纠正原文再译，不显示纠正版）；4) 难句回译校验：译文回译源语
//    与原意比对，对不上 content 重译一次，仍对不上标未锁定不进长久缓存。
// 先纠语法再翻、temperature 0、长久缓存保留。界面不加按钮不显示多版。
// v5.6.6：Groq/Gemini temperature 降 0，同一句措辞尽量稳定（长久缓存锁定为主）。
// v5.6.5：语音转写翻译带 ASR 纠错提示——同音误听先还原原意，听不清标不确定不编造。
// v5.6.1：翻译先纠错——大模型提示词要求默默纠正客户原文的拼写/语法/口语
// 省略/打字错误后按原意翻（тонаж 是 тоннаж 吨位拼错，不能按 тон 语气翻），
// 物流/门业语境优先；免费链路预处理同步修易混词，旧译文缓存作废重译。
// v5.6.0：语音输入 Groq Whisper 转写——content 录音发来，后台用本机已存
// Groq Key 调 whisper-large-v3-turbo（中文、保留标点），Key 不进 content/分发包；
// 无 Key/失败回 {ok:false}，content 回退浏览器 Web Speech 识别。
// v5.5.0：可选大模型翻译双免费轮换——Groq openai/gpt-oss-120b 优先，
// 限流/超时/5xx 自动切 Gemini 3.5 Flash-Lite 免费版，都失败回退免费链路。
// 两个 Key 都只由用户本人在设置里粘贴、只存 chrome.storage.local，后台读取后
// 直连官方 API；分发包不带任何 Key。ChatGPT/Grok App 账号不能当 API 用，不接。
// 语音助手请求经这里转发：https 页面直连 http://127.0.0.1 会被 Chrome
// 私有网络访问(PNA)/CORS 拦下；扩展 SW + host_permissions 可直连本机助手。
// v4.5.0 免刷新更新：更新覆盖文件后 content 请求 dfy-reload，这里先记下
// 待重注入标记再 chrome.runtime.reload()；新版 SW 启动后查到标记，自动把
// 新版 page-hook(MAIN)+content 重注入所有已打开的 WhatsApp 标签页，
// 旧版 content 先 teardown，工具栏原地换新，用户不用刷新 WhatsApp。
const HELPER = 'http://127.0.0.1:8765';
const WA_URL = 'https://web.whatsapp.com/*';

function classify(e) {
  const m = String((e && e.message) || e || '');
  if (/abort|timeout/i.test(m)) return '助手响应超时';
  if (/failed to fetch|networkerror|load failed/i.test(m)) {
    return '连不上 127.0.0.1:8765（助手未响应或被浏览器拦）';
  }
  return m.slice(0, 120) || '未知错误';
}

async function helperFetch(path, opts, timeoutMs) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(HELPER + path, { cache: 'no-store', ...opts, signal: ctl.signal });
    const data = await r.json().catch(() => null);
    if (!r.ok) return { ok: false, status: r.status, error: (data && data.error) || ('助手返回 HTTP ' + r.status) };
    // v5.2.2：200 但不是 JSON（响应被掐/串话）不能当成功空数据回前端，
    // 否则前端会误诊「助手版本太旧」。
    if (!data || typeof data !== 'object') {
      return { ok: false, status: r.status, error: '助手返回内容异常，请重启语音助手后再试' };
    }
    return { ok: true, status: r.status, data };
  } catch (e) {
    console.warn('[dfy-bg] helper fetch failed:', path, e);
    return { ok: false, status: 0, error: classify(e) };
  } finally {
    clearTimeout(t);
  }
}

// 注入前在隔离世界清旧版：有 teardown 就调它；没有（4.4 及更早）兜底删节点+清守卫，
// 否则旧守卫会让新版 content 直接 return，工具栏还是旧的。
function dfyCleanupOldInTab() {
  // 先换代际令牌：孤儿旧 content 下次扫描发现代际已换会自 teardown，
  // 不再重建旧工具栏/重绘「更新 v旧版」（更新提示循环根因，v5.0.1）
  try { document.documentElement.dataset.dfyGen = 'reloading-' + Date.now(); } catch (e) {}
  try {
    if (typeof window.__dfyWaTranslateCleanup === 'function') window.__dfyWaTranslateCleanup();
  } catch (e) { /* ignore */ }
  ['dfy-toolbar', 'dfy-phrases', 'dfy-pi', 'dfy-customers', 'dfy-toast', 'dfy-style', 'dfy-glass-svg']
    .forEach((id) => { const n = document.getElementById(id); if (n) n.remove(); });
  try { document.documentElement.classList.remove('dfy-refract'); } catch (e) { /* ignore */ }
  try { delete window.__dfyWaTranslateVersion; } catch (e) { /* ignore */ }
  try { delete window.__dfyWaTranslateV31; } catch (e) { /* ignore */ }
  return true;
}

async function reinjectWhatsAppTabs(reason) {
  if (!chrome.scripting || !chrome.tabs) return { ok: false, error: 'no scripting/tabs' };
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: WA_URL }); } catch (e) {
    console.warn('[dfy-bg] tabs.query failed:', e);
    return { ok: false, error: classify(e) };
  }
  let done = 0;
  for (const tab of tabs) {
    if (!tab || tab.id == null) continue;
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: dfyCleanupOldInTab });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id }, world: 'MAIN', files: ['page-hook.js'],
      }).catch((e) => console.warn('[dfy-bg] page-hook reinject failed:', tab.id, e));
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      done++;
    } catch (e) {
      console.warn('[dfy-bg] reinject failed:', reason, tab.id, e);
    }
  }
  console.log('[dfy-bg] reinjected into', done, '/', tabs.length, 'WhatsApp tabs (', reason, ')');
  return { ok: true, tabs: tabs.length, done };
}

// SW 每次启动都查待重注入标记：更新重载后新版 SW 一起来就把新版塞回已打开的页面。
(async () => {
  try {
    const got = await chrome.storage.local.get('dfyPendingReinject');
    const pending = got && got.dfyPendingReinject;
    if (pending) {
      await chrome.storage.local.remove('dfyPendingReinject');
      await reinjectWhatsAppTabs('pending-reinject v' + (pending.version || ''));
    }
  } catch (e) { console.warn('[dfy-bg] pending reinject check failed:', e); }
})();

// 手动在扩展页点刷新/装新版时同样原地换新，不用刷新 WhatsApp。
chrome.runtime.onInstalled.addListener((details) => {
  if (details && (details.reason === 'update' || details.reason === 'install')) {
    setTimeout(() => { reinjectWhatsAppTabs('onInstalled:' + details.reason); }, 300);
  }
});

// ---------- v5.5.0 大模型翻译（Groq + Gemini 双免费轮换，可选） ----------
// 顺序：Groq 优先（实测快）→ Gemini 免费版 → content 回退 Google 免费链路。
// 429 进冷却期（优先用 Retry-After，否则 10 分钟），冷却中直接用另一家，
// 不让每条消息都先撞一次限流；401/403 标记错 Key（只存 Key 指纹哈希，
// 不存 Key 本身到状态里），同一把错 Key 不再反复重试，换 Key 自动清标记。
const DFY_GROQ_MODEL = 'openai/gpt-oss-120b';
const DFY_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const DFY_LLM_KEY_FIELDS = { groq: 'dfyGroqKeyV1', gemini: 'dfyGeminiKeyV1' };
const DFY_LANG_NAMES = {
  ru: 'Russian', en: 'English', 'zh-CN': 'Simplified Chinese', zh: 'Simplified Chinese',
  uk: 'Ukrainian', uz: 'Uzbek', kk: 'Kazakh', ky: 'Kyrgyz', tg: 'Tajik',
  tr: 'Turkish', az: 'Azerbaijani', ar: 'Arabic', fa: 'Persian', ur: 'Urdu',
  es: 'Spanish', pt: 'Portuguese', fr: 'French', de: 'German',
};
// v5.6.7 门业术语表：固定译法注入提示词，俄语为主兼英乌。数字/价格/型号/
// 尺寸/交期原样保留的校验在 content 照旧（preservesCritical）。
const DFY_GLOSSARY_PROMPT =
  'Fixed door-trade glossary (use exactly these renderings): ' +
  '钢制入户门 = стальная входная дверь / steel entrance door / сталеві вхідні двері; ' +
  '防盗门 = бронированная дверь / security door; 电子锁 = электронный замок / electronic lock / електронний замок; ' +
  '锁具 = замок / lock / замок; 把手 = ручка / handle / ручка; 铰链/合页 = петли / hinges / петлі; ' +
  '钢板厚度 = толщина стального листа / steel sheet thickness / товщина сталевого листа; ' +
  '门框 = дверная коробка / door frame / дверна коробка; 门扇 = дверное полотно / door leaf; ' +
  '木纹饰面 = покрытие под дерево / wood-grain finish; 樘/套 (door unit) = шт. / pcs / шт.; ' +
  '样品 = образец / sample / зразок; 吨位 = тоннаж / tonnage / тоннаж; ' +
  '装柜 = загрузка контейнера / container loading / завантаження контейнера; ' +
  '出厂价 = цена с завода / ex-factory price / ціна із заводу; FOB keep as FOB; ' +
  '批发 = опт / wholesale / опт; 零售 = розница / retail / роздріб; ' +
  '尺寸 = размер / size / розмір; 门洞 = дверной проём / door opening / дверний проріз; ' +
  '交期 = срок производства / lead time; 定金 = задаток / deposit; 尾款 = остаток / balance; ' +
  '目录 = каталог / catalog / каталог; 型号 = модель / model / модель. ';
// v5.6.8 俚语/缩写/混语：聊天里客户常打缩写、混两种语言，整句按意思译。
const DFY_SLANG_PROMPT =
  'Chat slang/abbreviations (expand by meaning, never translate letter by letter): ' +
  'Russian спс/спасиб=thanks, пож/пжл=please, щас=now, норм=ok/fine, ок=ok, ' +
  'че/чё=what, скока=how much, тока=only, тож=also, мож=maybe, нада=need, ' +
  'хз=don\'t know, имхо=in my opinion, кст=by the way, др=birthday/other by context, ' +
  'лп/лучший друг by context, зп=salary, нал=cash, безнал=bank transfer, ' +
  'предоплата/предоплату=prepayment, отгрузка/отгрузить=shipment/ship, ' +
  'ж/д=railway, фура=truck, таможня=customs, растаможка=customs clearance; ' +
  'English pls/plz=please, thx/tks=thanks, asap=as soon as possible, ' +
  'btw=by the way, fyi=for your information, qty=quantity, pcs=pieces, ' +
  'moq=minimum order quantity, eta=estimated arrival, cod=cash on delivery, ' +
  'tt=telegraphic transfer/bank transfer, pi=proforma invoice, ci=commercial invoice, ' +
  'bl=bill of lading, gw/nw=gross/net weight, cbm=cubic metres, u=you, ur=your, ' +
  'wanna=want to, gonna=going to, dunno=don\'t know; ' +
  'Ukrainian дякую=thanks, будь ласка=please, скільки=how much, треба=need, ' +
  'зараз=now, добре=ok; Kazakh рахмет=thanks, қанша=how much, керек=need, ' +
  'қазір=now, жақсы=ok (often typed in Russian letters: рахмет, канша, керек, казир, жаксы). ' +
  'Customers often mix two languages in one message (e.g. Russian + Kazakh/Uzbek/English words): ' +
  'understand the whole sentence as one meaning and translate it as one natural sentence, ' +
  'do not switch languages word by word. ' +
  'Personal names, company names and place names: keep the original spelling or use the ' +
  'standard transliteration (Алматы=Almaty/阿拉木图, Ташкент=Tashkent/塔什干, ' +
  'Бишкек=Bishkek/比什凯克, Душанбе=Dushanbe/杜尚别, Ашхабад=Ashgabat/阿什哈巴德); ' +
  'never translate a name into a common noun. ';
function dfyUserGlossaryPrompt(entries) {
  const list = (Array.isArray(entries) ? entries : [])
    .filter((e) => e && e.from && e.to).slice(0, 100);
  if (!list.length) return '';
  return 'USER CORRECTION MEMORY (highest priority, overrides the built-in glossary): ' +
    'whenever the source contains the left side, render it exactly as the right side: ' +
    list.map((e) => String(e.from).slice(0, 80) + ' = ' + String(e.to).slice(0, 80)).join('; ') + '. ';
}
function dfyLlmSystemPrompt(tl, voice, opts) {
  const hard = !!(opts && opts.hard);
  const hasContext = !!(opts && opts.hasContext);
  const target = DFY_LANG_NAMES[tl] || tl;
  return 'You are a professional translator for WhatsApp business chats in the steel entrance door trade. ' +
    'Translate the user message into ' + target + '. The sender often types fast with spelling mistakes, ' +
    'grammar errors, missing words and colloquial shortcuts: first silently correct obvious typos and ' +
    'grammar in the source and work out what the sender actually meant, then translate that intended ' +
    'meaning — never translate a misspelled word literally as a different word. Prefer the door-trade and ' +
    'logistics reading when a word is ambiguous: e.g. Russian "тонаж" is a misspelling of "тоннаж" ' +
    '(tonnage/load capacity, 吨位), NOT "тон" (tone of voice), so "На это тонаж не позволяет" means the ' +
    'tonnage does not allow loading it that way; "груз" = cargo, "грузовик" = truck, "поместится" = will ' +
    'it fit, "общий вес" = total weight, "контейнер" = container, "отгрузка" = shipment, "доставка" = ' +
    'delivery, "замок" = door lock (not castle), "двери" = doors, "каталог" = catalog, "скидка" = discount. ' +
    'Same for every language the customer may write in (door / price / delivery / catalog / discount / ' +
    'wholesale / order / payment / container / lock): Uzbek eshik/narx/yetkazib berish/katalog/chegirma/' +
    'ulgurji/buyurtma/to\'lov/konteyner/qulf; Kazakh есік/баға/жеткізу/каталог/жеңілдік/көтерме/' +
    'тапсырыс/төлем/контейнер/құлып (often typed on a Russian keyboard: есик, бага, толем); ' +
    'Kyrgyz эшик/баа/жеткирүү/каталог/арзандатуу/дүң/заказ/төлөм/контейнер/кулпу; ' +
    'Tajik дар/нарх/расонидан/каталог/тахфиф/яклухт/фармоиш/пардохт/контейнер/қулф; ' +
    'Turkish kapı/fiyat/teslimat/katalog/indirim/toptan/sipariş/ödeme/konteyner/kilit ' +
    '(often typed without Turkish letters: kapi, siparis, odeme, celik=çelik steel); ' +
    'Azerbaijani qapı/qiymət/çatdırılma/kataloq/endirim/topdan/sifariş/ödəniş/konteyner/kilid; ' +
    'Arabic باب/سعر/توصيل/كتالوج/خصم/جملة/طلب/دفع/حاوية/قفل (ة often typed ه: شحنه=شحنة shipment); ' +
    'Persian در/قیمت/تحویل/کاتالوگ/تخفیف/عمده/سفارش/پرداخت/کانتینر/قفل; ' +
    'Urdu دروازہ/قیمت/ترسیل/کیٹلاگ/رعایت/تھوک/آرڈر/ادائیگی/کنٹینر/تالا; ' +
    'Spanish puerta/precio/entrega/catálogo/descuento/al por mayor/pedido/pago/contenedor/cerradura; ' +
    'Portuguese porta/preço/entrega/catálogo/desconto/atacado/pedido/pagamento/contêiner/fechadura; ' +
    'French porte/prix/livraison/catalogue/remise/en gros/commande/paiement/conteneur/serrure; ' +
    'German Tür/Preis/Lieferung/Katalog/Rabatt/Großhandel/Bestellung/Zahlung/Container/Schloss; ' +
    'Ukrainian двері/ціна/доставка/каталог/знижка/гурт/замовлення/оплата/контейнер/замок; ' +
    'English typos like contaner=container, wholsale=wholesale, delivry=delivery, cataloge=catalog. ' +
    'First understand the intended meaning, then rewrite it ' +
    'the way a native speaker would naturally say it in a business chat — never word-for-word Chinese-style ' +
    'translation. Keep numbers, prices, quantities, model numbers, sizes, lead times, phone numbers, links, ' +
    'emails and payment terms exactly unchanged; do not add or drop conditions, promises or questions. ' +
    DFY_GLOSSARY_PROMPT + DFY_SLANG_PROMPT +
    dfyUserGlossaryPrompt(opts && opts.userGlossary) +
    (hasContext ? 'The user message may start with a [Context] block of neighbouring chat ' +
      'messages and then a [Translate this] block. Use the context ONLY to understand ' +
      'elliptical, misspelled or incomplete wording in the target sentence (e.g. a fragment ' +
      'whose object is named in the next message). Translate ONLY the [Translate this] part; ' +
      'never translate, quote or mention the context. ' : '') +
    (hard ? 'This is a hard sentence (long, garbled grammar, or containing numbers/prices/models): ' +
      'work in two internal passes — first silently rewrite the corrected source sentence with ' +
      'numbers, negation, conditions and questions intact, then translate that corrected version. ' +
      'Output only the final translation, never the corrected source. ' : '') +
    ((opts && opts.retry) ? 'A previous translation of this sentence failed a meaning check: ' +
      're-read the source very carefully, especially negation, numbers, who does what, and ' +
      'conditions, and translate again. ' : '') +
    (voice ? 'IMPORTANT: the source is a speech-recognition transcript and may contain misheard words, '
      + 'wrong word endings and garbled names. First reconstruct the most plausible intended sentence '
      + 'in context, then translate it. If a word, name or number is genuinely unclear, mark that part '
      + 'in the translation with （听不清） instead of inventing a name, number or promise. ' : '') +
    'Output ONLY the translation, no quotes, no explanation.';
}
const dfyGroqSystemPrompt = dfyLlmSystemPrompt; // 兼容旧测试/命名

async function dfyKeyFingerprint(key) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    return [...new Uint8Array(buf)].slice(0, 8)
      .map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { return 'len' + key.length; }
}
async function dfyLoadLlmKeysAndState() {
  let got = {};
  try {
    got = await chrome.storage.local.get(
      ['dfyGroqKeyV1', 'dfyGeminiKeyV1', 'dfyLlmStateV1', 'dfyUserGlossaryV1']) || {};
  } catch (e) { /* 读不到就当没填，走免费链路 */ }
  const state = (got.dfyLlmStateV1 && typeof got.dfyLlmStateV1 === 'object')
    ? got.dfyLlmStateV1 : {};
  return {
    keys: {
      groq: String(got.dfyGroqKeyV1 || '').trim(),
      gemini: String(got.dfyGeminiKeyV1 || '').trim(),
    },
    state,
    userGlossary: Array.isArray(got.dfyUserGlossaryV1) ? got.dfyUserGlossaryV1 : [],
  };
}
async function dfySaveLlmState(state) {
  try { await chrome.storage.local.set({ dfyLlmStateV1: state }); } catch (e) { /* ignore */ }
}
function dfyRetryAfterMs(r) {
  try {
    const v = r.headers && r.headers.get && r.headers.get('retry-after');
    if (!v) return 0;
    const sec = Number(v);
    if (Number.isFinite(sec) && sec > 0) return Math.min(sec * 1000, 3600000);
    const at = Date.parse(v);
    if (Number.isFinite(at)) return Math.max(0, Math.min(at - Date.now(), 3600000));
  } catch (e) { /* ignore */ }
  return 0;
}
async function dfyGroqAttempt(key, text, tl, timeoutMs, voice, extra) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: DFY_GROQ_MODEL,
        messages: [
          { role: 'system', content: (extra && extra.system) ||
              dfyLlmSystemPrompt(tl, voice, extra) },
          { role: 'user', content: text },
        ],
        temperature: 0,
        // 难句更长思考（Groq 现档 gpt-oss-120b 已是免费最强档，不换模型冒险）
        reasoning_effort: (extra && extra.hard) ? 'medium' : 'low',
        include_reasoning: false,
        max_completion_tokens: Math.min(1200, Math.max(512, text.length * 4)),
      }),
    });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      return { ok: false, status: r.status, error: 'groq http ' + r.status, retryAfterMs: dfyRetryAfterMs(r) };
    }
    const out = data && data.choices && data.choices[0] && data.choices[0].message &&
      String(data.choices[0].message.content || '').trim();
    if (!out) return { ok: false, status: r.status, error: 'groq empty' };
    return { ok: true, status: r.status, text: out, provider: 'groq' };
  } catch (e) {
    return { ok: false, status: 0, error: classify(e) };
  } finally {
    clearTimeout(t);
  }
}
async function dfyGeminiAttempt(key, text, tl, timeoutMs, voice, extra) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    // Key 只放 x-goog-api-key header，绝不进 URL（官方要求，避免进日志/历史）
    const r = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/' +
        DFY_GEMINI_MODEL + ':generateContent', {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: (extra && extra.system) || dfyLlmSystemPrompt(tl, voice, extra) }] },
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: Math.min(1200, Math.max(512, text.length * 4)),
            // 简单句 MINIMAL 求快；难句 LOW 更长思考（更强档免费可用性未核实，不冒险换）
            thinkingConfig: {
              thinkingLevel: (extra && extra.hard) ? 'LOW' : 'MINIMAL',
              includeThoughts: false,
            },
          },
        }),
      });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      return { ok: false, status: r.status, error: 'gemini http ' + r.status, retryAfterMs: dfyRetryAfterMs(r) };
    }
    const parts = data && data.candidates && data.candidates[0] &&
      data.candidates[0].content && data.candidates[0].content.parts;
    const out = Array.isArray(parts)
      ? parts.filter((part) => part && !part.thought && part.text)
          .map((part) => String(part.text)).join('').trim()
      : '';
    if (!out) return { ok: false, status: r.status, error: 'gemini empty' };
    return { ok: true, status: r.status, text: out, provider: 'gemini' };
  } catch (e) {
    return { ok: false, status: 0, error: classify(e) };
  } finally {
    clearTimeout(t);
  }
}
const DFY_LLM_ATTEMPTS = { groq: dfyGroqAttempt, gemini: dfyGeminiAttempt };

async function dfyLlmTranslate(msg) {
  const text = String(msg.text || '').slice(0, 4000);
  if (!text.trim()) return { ok: false, status: 0, error: 'empty' };
  const tl = String(msg.tl || 'zh-CN');
  // v5.6.7 上下文：只拼进发给已配置模型的请求，免费链路在 content 不带上下文
  // v5.6.8 上下文加深：最近约6条，每条截240字、总长截1200字防烧额度
  let ctx = Array.isArray(msg.context)
    ? msg.context.map((c) => String(c || '').trim().slice(0, 240)).filter(Boolean).slice(-6)
    : [];
  while (ctx.length > 1 && ctx.join('\n').length > 1200) ctx = ctx.slice(1);
  const payload = ctx.length
    ? '[Context]\n' + ctx.join('\n') + '\n\n[Translate this]\n' + text
    : text;
  const { keys, state, userGlossary } = await dfyLoadLlmKeysAndState();
  const extra = { hard: !!msg.hard, retry: !!msg.retry, hasContext: ctx.length > 0,
    userGlossary };
  const order = ['groq', 'gemini'].filter((name) => keys[name]);
  if (!order.length) return { ok: false, status: 0, error: 'no-key' };
  const deadline = Date.now() + (msg.hard ? 7000 : 4600);
  let last = { ok: false, status: 0, error: 'llm unavailable' };
  let stateDirty = false;
  for (let i = 0; i < order.length; i++) {
    const name = order[i];
    const st = (state[name] && typeof state[name] === 'object') ? state[name] : {};
    const fp = await dfyKeyFingerprint(keys[name]);
    if (st.badKeyFingerprint && st.badKeyFingerprint === fp) {
      last = { ok: false, status: st.lastStatus || 401, error: name + ' key invalid (cached)' };
      continue; // 同一把错 Key 不再撞，直接试下一家
    }
    if (st.cooldownUntil && st.cooldownUntil > Date.now()) {
      last = { ok: false, status: st.lastStatus || 429, error: name + ' cooldown' };
      continue; // 限流冷却中直接用另一家，不拖慢
    }
    const remaining = deadline - Date.now();
    if (remaining < 400) break;
    const hasNext = order.slice(i + 1).some((n) => {
      const s2 = state[n] || {};
      return !(s2.cooldownUntil > Date.now());
    });
    const timeoutMs = Math.min(msg.hard ? 3200 : (hasNext ? 2000 : 2500), remaining);
    const r = await DFY_LLM_ATTEMPTS[name](keys[name], payload, tl, timeoutMs, !!msg.voice, extra);
    if (r.ok) {
      if (state[name]) { delete state[name]; stateDirty = true; }
      if (stateDirty) await dfySaveLlmState(state);
      return r;
    }
    last = r;
    if (r.status === 401 || r.status === 403) {
      state[name] = { badKeyFingerprint: fp, lastStatus: r.status, at: Date.now() };
    } else if (r.status === 429) {
      state[name] = {
        cooldownUntil: Date.now() + (r.retryAfterMs || 10 * 60 * 1000),
        lastStatus: 429, at: Date.now(),
      };
    } else {
      // 超时/5xx/400/空响应：短冷却后下次再试，本次立刻切下一家
      state[name] = { cooldownUntil: Date.now() + 60000, lastStatus: r.status || 0, at: Date.now() };
    }
    stateDirty = true;
  }
  if (stateDirty) await dfySaveLlmState(state);
  return last;
}

// ---------- v5.6.7 难句回译校验 ----------
// 译文回译回源语，再与原文原意比对（裁判只回 SAME/DIFF）。
// 校验服务不可用（无 Key/限流/超时）返回 checked:false，content 照常锁定，
// 不因校验通道故障惩罚译文；明确 DIFF 才触发重译/未锁定。
const DFY_BACKCHECK_JUDGE_SYSTEM =
  'You compare an original WhatsApp business message with a back-translation of its ' +
  'translation. The original may contain spelling/grammar errors; judge by intended ' +
  'meaning. Reply with exactly one word: SAME if the back-translation preserves the ' +
  'original meaning including numbers, negation, conditions, promises and questions; ' +
  'DIFF otherwise.';
async function dfyLlmBackCheck(msg) {
  const source = String(msg.source || '').slice(0, 4000);
  const translation = String(msg.translation || '').slice(0, 4000);
  const sl = String(msg.sl || 'ru');
  if (!source.trim() || !translation.trim()) return { ok: false, checked: false, error: 'empty' };
  const { keys, state } = await dfyLoadLlmKeysAndState();
  // 优先用与主译不同的那家回译+裁判（交叉校验），没有就用同一家
  const order = ['gemini', 'groq'].filter((n) => keys[n]);
  if (msg.provider === 'gemini') order.reverse();
  if (!order.length) return { ok: false, checked: false, error: 'no-key' };
  for (const name of order) {
    const st = state[name] || {};
    if (st.cooldownUntil && st.cooldownUntil > Date.now()) continue;
    const back = await DFY_LLM_ATTEMPTS[name](
      keys[name], translation, sl, 2500, false, {});
    if (!back.ok) continue;
    const payload = 'Original:\n' + source + '\n\nBack-translation:\n' + back.text +
      '\n\nSAME or DIFF?';
    const judge = await DFY_LLM_ATTEMPTS[name](keys[name], payload, 'en', 1800, false,
      { system: DFY_BACKCHECK_JUDGE_SYSTEM });
    if (!judge.ok) continue;
    const verdict = String(judge.text || '').trim().toUpperCase();
    if (verdict.startsWith('SAME')) return { ok: true, checked: true, same: true, provider: name };
    if (verdict.startsWith('DIFF')) return { ok: true, checked: true, same: false, provider: name };
  }
  return { ok: false, checked: false, error: 'backcheck-unavailable' };
}

// 兼容旧入口：单 Groq 调用（新链路走 dfyLlmTranslate 轮换）
async function dfyGroqTranslate(msg) {
  const { keys } = await dfyLoadLlmKeysAndState();
  if (!keys.groq) return { ok: false, status: 0, error: 'no-key' };
  const text = String(msg.text || '').slice(0, 4000);
  if (!text.trim()) return { ok: false, status: 0, error: 'empty' };
  return dfyGroqAttempt(keys.groq, text, String(msg.tl || 'zh-CN'), 2500, !!msg.voice);
}
async function dfyLlmStatus() {
  const { keys, state } = await dfyLoadLlmKeysAndState();
  const out = { ok: true };
  for (const name of ['groq', 'gemini']) {
    const st = state[name] || {};
    let badKey = false;
    if (keys[name] && st.badKeyFingerprint) {
      badKey = st.badKeyFingerprint === await dfyKeyFingerprint(keys[name]);
    }
    out[name] = {
      enabled: !!keys[name],
      badKey,
      cooldownUntil: st.cooldownUntil || 0,
      lastStatus: st.lastStatus || 0,
    };
  }
  return out;
}
// 换/清 Key 时清掉该家的错 Key/冷却标记，新 Key 立刻能试
try {
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(async (changes, area) => {
      if (area !== 'local') return;
      const changed = Object.keys(DFY_LLM_KEY_FIELDS)
        .filter((name) => changes[DFY_LLM_KEY_FIELDS[name]]);
      if (!changed.length) return;
      const { state } = await dfyLoadLlmKeysAndState();
      let dirty = false;
      for (const name of changed) if (state[name]) { delete state[name]; dirty = true; }
      if (dirty) await dfySaveLlmState(state);
    });
  }
} catch (e) { /* ignore */ }


// ---------- v5.6.0 语音输入：Groq Whisper 大模型转写 ----------
const DFY_WHISPER_MODEL = 'whisper-large-v3-turbo';
async function dfyGroqTranscribe(msg) {
  const { keys } = await dfyLoadLlmKeysAndState();
  if (!keys.groq) return { ok: false, status: 0, error: 'no-key' };
  let bin;
  try {
    const raw = atob(String(msg.audioBase64 || ''));
    bin = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
  } catch (e) { return { ok: false, status: 0, error: 'audio-decode-failed' }; }
  if (bin.length < 1200) return { ok: false, status: 0, error: 'too-short' };
  if (bin.length > 25 * 1024 * 1024) return { ok: false, status: 0, error: 'audio-too-large' };
  const type = String(msg.contentType || 'audio/webm').split(';')[0];
  const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([bin], { type }), 'voice.' + ext);
  form.append('model', DFY_WHISPER_MODEL);
  form.append('language', 'zh');
  form.append('response_format', 'json');
  form.append('temperature', '0');
  form.append('prompt', '以下是简体中文商务对话，请保留标点符号。钢质入户门、防盗门、门框、锁具、把手、铰链、钢板厚度、木纹饰面、批发、OEM、出厂价、定金、尾款、交期、目录、型号、尺寸、数量、美元、哈萨克斯坦、乌兹别克斯坦、阿拉木图、塔什干。');
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 45000);
  try {
    const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: 'Bearer ' + keys.groq },
      body: form,
    });
    const data = await r.json().catch(() => null);
    if (!r.ok) return { ok: false, status: r.status, error: 'groq-whisper http ' + r.status };
    const text = String((data && data.text) || '').trim();
    if (!text) return { ok: false, status: r.status, error: 'groq-whisper empty' };
    return { ok: true, status: r.status, text, provider: 'groq-whisper', model: DFY_WHISPER_MODEL };
  } catch (e) {
    return { ok: false, status: 0, error: classify(e) };
  } finally { clearTimeout(t); }
}

const MSG_ROUTES = {
  'dfy-helper-health': ['/health', 'GET', 3000],
  'dfy-update-check': ['/update/check', 'GET', 40000], // v5.2.2：助手多线路检查最长15秒+curl兜底，原15秒同限竞态会掐断响应
  'dfy-update-apply': ['/update/apply', 'POST', 180000],
  'dfy-update-status': ['/update/status', 'GET', 5000],
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return;
  if (msg.type === 'dfy-reload') {
    // 先记待重注入标记（新版 SW 启动后据此重注入已打开的 WhatsApp），再重载扩展
    (async () => {
      try {
        await chrome.storage.local.set({
          dfyPendingReinject: { version: String(msg.version || ''), at: Date.now() },
          dfyInstalledVersion: String(msg.version || ''),
        });
      } catch (e) { /* 标记失败也照常重载，onInstalled 兜底 */ }
      sendResponse({ ok: true });
      setTimeout(() => { try { chrome.runtime.reload(); } catch (e) { /* ignore */ } }, 150);
    })();
    return true;
  }
  if (msg.type === 'dfy-llm-translate' || msg.type === 'dfy-groq-translate') {
    dfyLlmTranslate(msg).then(sendResponse,
      (e) => sendResponse({ ok: false, status: 0, error: classify(e) }));
    return true;
  }
  if (msg.type === 'dfy-llm-backcheck') {
    dfyLlmBackCheck(msg).then(sendResponse,
      (e) => sendResponse({ ok: false, checked: false, error: classify(e) }));
    return true;
  }
  if (msg.type === 'dfy-groq-transcribe') {
    dfyGroqTranscribe(msg).then(sendResponse,
      (e) => sendResponse({ ok: false, status: 0, error: classify(e) }));
    return true;
  }
  if (msg.type === 'dfy-llm-status') {
    dfyLlmStatus().then(sendResponse,
      (e) => sendResponse({ ok: false, error: classify(e) }));
    return true;
  }
  if (msg.type !== 'dfy-helper-transcribe' && !MSG_ROUTES[msg.type]) return;
  (async () => {
    if (MSG_ROUTES[msg.type]) {
      let [path, method, timeout] = MSG_ROUTES[msg.type];
      if (msg.force && path === '/update/check') path += '?force=1&t=' + Date.now();
      sendResponse(await helperFetch(path, { method }, timeout));
      return;
    }
    let body;
    try {
      const bin = atob(msg.audioBase64 || '');
      body = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) body[i] = bin.charCodeAt(i);
    } catch (e) {
      sendResponse({ ok: false, status: 0, error: '音频数据解码失败' });
      return;
    }
    const lang = String(msg.language || '').replace(/[^a-z-]/gi, '');
    sendResponse(await helperFetch('/transcribe' + (lang ? '?lang=' + encodeURIComponent(lang) : ''), {
      method: 'POST',
      headers: { 'Content-Type': msg.contentType || 'audio/ogg' },
      body,
    }, 120000));
  })();
  return true; // 异步 sendResponse
});
