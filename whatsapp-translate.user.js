// ==UserScript==
// @name         WhatsApp 翻译助手（大肥鱼）
// @namespace    dafeiyu
// @version      5.6.9
// @description  外文自然译中文（含自己发的，纯号码/链接不译）；输入中文一键译所选语种自然商务说法（不自动发送）；语音输入说中文填入（Chrome扩展版已保存Groq Key走Whisper大模型，无Key/油猴版回退浏览器识别）；常用话术库；自动PI；客户卡与跟进提醒；语音助手开着时自动转写；有新版一键自动更新
// @match        https://web.whatsapp.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==


// WhatsApp 翻译助手 v5.6.9（大肥鱼）
// v5.6.9 只简化显示（杨总：太复杂，就给最准确的一个）：文字/语音只显示
// 最终译文一版，不显示未锁定/来源/置信度小字，语音不显示原文行，听不清
// 只句末加？；重译按钮默认隐藏，悬停/点译文块才出现。后台准确度管线
// （上下文6条/纠正记忆/术语/难句回译/数字核对/免费自动升级/温度0/
// 长久缓存锁定）全保留不动。
// v5.6.8 七项整合改善（一次定版不分多版）：1)上下文加深最近约6条；
// 2)个人纠正记忆（设置「原文=固定译法」存本机优先内置术语）；3)语音转写
// 门业词提示+同音错词扩充、低置信不锁定；4)俚语缩写混语+人名地名不乱译；
// 5)数字/单位/货币/日期二次核对不一致重译一次仍不一致未锁定；6)免费链路
// 未锁定、大模型可用后自动升级（上限冷却）；7)每条译文旁小「重译」按钮。
// v5.6.7 准确度组合：入站翻译带同聊天前后各1-2条原文作理解上下文（只发给
// 已配置的大模型、免费链路不带，扩展自注入译文不当上下文），缓存键含上下文
// 哈希；门业术语表固定译法；难句（长/乱/带数字价格型号）更长思考+内部两遍
// 纠语法，并做回译校验，对不上重译一次仍对不上标未锁定不进长久缓存。
// 简单句快译不变，先纠语法再翻、temperature 0、长久缓存保留，不加按钮不多版。
// v5.6.6：同一句永远一个译法——文字/语音译文缓存从 sessionStorage 改长久保存
// （chrome.storage.local，油猴版 localStorage），关浏览器/隔天/重启命中旧译文；
// 任一引擎（大模型/免费链路）第一次译定即锁定，不再因限流回退后重试换措辞；
// 旧 sessionStorage 缓存迁移延续原措辞；大模型 temperature 降 0。
// v5.6.5：修语音串话与转写错译——缓存改音频哈希+消息ID双键、旧语音缓存作废；
// 抓取只认本次点击后新建/播放的捕获且时长容差收紧，气泡时长不再误读时间戳；
// 语音转写先纠同音错词再翻（大模型带ASR纠错提示），助手低置信标「听不清/不确定」
// 不编造。
// v5.6.4：修长消息只翻最后一句——多段自动回复每段一个正文节点，旧版只取
// 最后一个可译节点（STOLYAR.KG 只译出「城市或地区」）。现 copyable-text
// 正文容器整条结构化抽取，多段/列表/链接/电话全拼全译，换行保留。
// v5.6.3：修悬浮球打不开——v5.6.2 在外框上 setPointerCapture，真机 Chrome
// 把随后的 click 改发给外框，球按钮的 onclick 收不到。现去掉外框捕获，
// 短按松手(pointerup 未超拖动阈值)直接展开，不依赖 click 到达按钮；
// 展开回固定默认位置（输入框上方），收起回球拖到的位置。
// v5.6.2：收起后的「译」悬浮球可拖动，位置记本机，窗口变小夹回可见区。
// v5.6.1：翻译先纠错——客户原文拼写/语法/口语错误先纠正再按原意翻
// （тонаж=тоннаж吨位拼错，不能翻成语气）；大模型提示词+免费链路预处理
// 易混词修正+术语评分+译后兜底，旧译文缓存作废重译。
// v5.6.3：易混词表扩到全部16种支持语言（俄/英/乌兹别克/哈萨克/吉尔吉斯/
// 塔吉克/土耳其/阿塞拜疆/阿拉伯/波斯/乌尔都/西/葡/法/德/中文，另含乌克兰文
// 来信），只收真实常见错拼、不碰正常词同形（如俄文 жук 甲虫、波斯文 جمله
// 句子都不改），缓存升 v563 重译。
// v5.6.0：语音输入——工具栏麦克风按钮，点击开始/再点结束（按住说话松开结束），
// 中文转文字填入输入框不自动发；优先已保存 Groq Key 走 Whisper 大模型
// （whisper-large-v3-turbo，保留标点），无 Key/失败回退浏览器 Web Speech 识别，
// 都失败明确提示且保留打字。识别后点「中文→译文」一键译所选外文填入。
// v5.5.1：修 Key 保存状态看不清——保存后按钮变「已保存 ✓」并禁用、状态行和
// 输入框占位显示尾号（只尾4位、绝不回显完整 Key），顶部汇总已保存几个（x/2），
// 重开设置从本机存储读回状态，清除后变未保存；玻璃通透度滑杆去掉、固定最通透，
// 玻璃厚度加强（双层斜面高光/侧壁折射/底部透光/层叠投影，像厚玻璃板）。
// v5.5.0：大模型翻译双免费轮换——Groq（gpt-oss-120b，实测中位约0.9秒）优先，
// 限流/超时自动切 Gemini 3.5 Flash-Lite 免费版，都失败回退免费链路不空白。
// 两个 Key 都在设置齿轮里粘贴、只存本机 chrome.storage.local，分发包不带 Key；
// Gemini 用同一 Google 账号在 AI Studio 领免费 Key（App 账号不等于 API 额度，
// ChatGPT/Grok API 通常另付费不接）。429 进冷却不反复撞，错 Key 标记不重试；
// 并发上限2、每分钟最多8次大模型请求，超了走免费链路；预置话术仍人工译文。
// v5.3.0：文字翻译去中式直译——先把中文商务简称/省略句展开成完整原意再译，
// 译后用门业术语表和当地商务说法润色；14条预置话术俄/英用人工自然译文；
// 数字/价格/型号/尺寸/电话/链接做关键信息校验，丢失就占位保护重译；
// Chrome 本机 Translator 语言包已下载时与 Google 并行候选评分择优，不自动
// 下载、不新增第三方服务/Key。纯手机号/链接/邮箱/验证码/型号/金额/尺寸不译，
// 正文抽取只认 selectable/copyable 节点，不再全行兜底抓别家扩展 UI 文案。
// v5.2.2：修查更新误报「语音助手版本太旧（v5.2.1）」——后台查更新超时15秒与
// 助手多线路检查15秒同限竞态，慢线路时响应被掐/异常被误诊成助手太旧。后台超时
// 提到40秒、前端45秒；响应缺 update 字段先自动重试一次（第二次走助手60秒缓存）；
// 只有助手版本真比扩展旧才报太旧，同版异常明说重启助手。助手查更新接口异常也
// 保证返回带 update 字段的 JSON，不再断连接。
// v5.2.1：修 Mac 查更新全线路失败——helper 用 certifi 证书+系统/环境代理，
// urllib 失败再用系统 curl 兜底（不关证书校验），错误按证书/DNS/代理/超时分类提示；
// 降更新并发，Mac 提示改 .command。旧 Mac 需手动覆盖一次。
// v5.2.0：新增客户卡+跟进提醒——工具栏「客户」入口带到期徽标；按消息 data-id 的
// JID/手机号识别客户（同名不串卡，群聊单独标识，识别不到号码按名字并提示核对）；
// 记国家/城市/首选语言/类型/数量/尺寸/型号/预算/阶段/下一步/备注/最近联系/
// 下次跟进/时间线，只存本机不上传、不自动发消息；打开已设语言客户自动切发文语种
// 并 toast 明示；提醒快捷明天/3天后/下周，全部客户可搜索筛选，导出/导入 JSON 备份。
// 玻璃厚度质感：工具栏边缘厚度+内折射高光+底部柔和分层阴影，像厚玻璃浮在页面上，
// 保持真通透、零彩虹、无白边、光随指动小光区；客户/话术/PI 面板实色可读+细腻边缘。
// v5.1.1：去掉 PI 表单顶部重复的生成语言选择（只留底部生成按钮旁一处，
// 自动记住不变）；底部精简为两行紧凑布局——生成 PI PDF+生成语言 /
// 打印/另存+摘要填入+摘要语言+保存草稿，按钮文案缩短、间距收紧。
// v5.1.0：PI 合同章+卖家签字可填字段——表单里上传合同章图片（自动去白底/
// 裁边/压缩），签字可上传图片或手写签名板绘制，上传一次本地记住，生成
// PDF/打印时签字落在卖家签字线上、合同章微倾斜压线盖章；各自可开关、
// 可换图、可删除。图只存模板不进历史 PI，避免存储膨胀。
// v5.0.7：修点 PI 语言选项直接退出 PI 面板——菜单挂 body 顶层后，旧版残留的
// 点面板外关闭监听（无菜单豁免）把菜单点击当面板外点击。语言菜单/触发器在
// window 捕获阶段拦下 pointerdown，旧监听收不到；面板关闭监听加代际守卫并
// 注册 teardown 注销。PI/摘要语言扩到乌兹别克/哈萨克/吉尔吉斯/塔吉克/土耳其/
// 阿塞拜疆/阿拉伯/波斯/乌尔都/西/葡/法/德（纯语种+英双语，摘要全语种可选）。
// v5.0.6：修 PI 语言下拉点不动/点开没选项——菜单原在面板内，面板
// overflow:hidden+毛玻璃(backdrop-filter 成包含块)把 fixed 菜单裁掉；
// 改菜单挂到 body 顶层(portal)全选项渲染；选择器外层 label 改 div，
// 不再把点击转发给按钮造成开/关双击。生成/摘要语言都可点可选。
// v5.0.5：PI 摘要语言独立可选（俄/英/中，摘要按钮旁选择器，自动记住，
// 不再跟随 PDF 生成语言）；底部改三行固定布局，PDF 生成语言选择与摘要语言
// 选择都始终可见，不被挤没。
// v5.0.4：PI 生成语言改自定义深色下拉（原生 select 展开选项白底白字看不见），
// 顶部与底部两个选择器全选项深底白字/浅底黑字可读，选中打勾，菜单不被面板裁掉。
// v5.0.3：PI 底部改两行固定布局，生成语言选择紧挨「生成 PI PDF」且始终可见，
// 不再被同排按钮挤到换行/面板外。
// v5.0.2：自动查更新一周一次（手动随时可查）；按钮永不自动显示「更新 vX」，
// 孤儿旧脚本重绘更新提示会被守卫立刻改回「检查更新」，更新提示循环绝迹。
// v5.0.1：根治更新提示循环——扩展重载后旧 content 成孤儿脚本，其定时扫描会
// 重建/重绘旧工具栏的「更新 vX」按钮。加 DOM 代际令牌：新版注入写代际，
// 旧版每次扫描/绘制前发现代际已换就自 teardown，绝不再碰工具栏；
// ensureToolbar/paintUpdateBtn 校验工具栏版本，旧栏直接拆掉重建。
// v5.0.0：「生成 PI PDF」按钮旁加生成语言快捷选择（纯英/纯俄/英俄/中英/中俄），
// 与表单顶部选择同步、自动记住，PDF/打印/摘要同步。
// v4.9.9：玻璃通透质感终版精修——tint 更薄、blur 更细、对比微提，
// 顶部镜面与底部沉影分层，按钮半透玻璃；漫射光小区域、面板实色不变。
// v4.9.8：更新只点一遍——手动点「检查更新」查到新版直接同一次点击下载安装，
// 不再先变「更新 vX」等第二下；更新完成清旧新版标记并重置每日计时，
// 自动检查严格一天一次（更新后当天不再复查）。
// v4.9.7：悬停漫射光区域缩小——只照指针左右约两个按钮宽（总宽≈210px），
// 不再整栏发亮；光核仍突出重点。无白边无固定光无彩虹。
// v4.9.6：焦点漫射光突出重点——收紧光核、四层多段衰减拉开明暗差。
// v4.9.5：参考图级清透液态玻璃（背景透出、指针漫射光最强向外衰减，
// 内容透出）；悬停漫反射光（大范围低亮多段衰减，无光斑热点）；无白边、
// 无固定光、无彩虹（单通道低强度折射不变）；主按钮改半透玻璃非实心白。
// v4.9.3：去掉固定环境光晕（左右绿/蓝漫溢+彩色外发光+表面 tint 全撤，
// 环境色采样停用）；只留鼠标经过的光随指动 + 点击按钮涟漪。
// v4.9.2：华为沉浸光感=光随指动（鼠标经过工具栏/按钮有柔光平滑跟随）
// + 点击按钮触点光晕涟漪扩散。
// v4.9.1：沉浸光感按公开做法重做（Apple liquid glass 分层：tint+blur/saturate/
// brightness+不对称镜面边+斜向 sheen；HarmonyOS：材质分级 THIN/ULTRA_THICK、
// 环境色漫溢、边缘流光、触点光晕）——修 v4.9 采样深色背景导致光晕近黑看不见：
// 环境色提亮到可见明度、工具栏真通透（alpha 下调）、光晕进表面 tint。
// 语音翻译静默：抓取前 armSilent，播放瞬间静音、抓完暂停并恢复，不出声。
// v4.9.0：华为沉浸光感加回——均匀宽幅环境光晕（左右对称冷/暖双光源+中央柔光、
// 大 blur 无热点不跟随指针、无彩虹）+ 工具栏外发光；面板实色不变。
// v4.8.1：实时折射保留但零彩虹——单通道位移（无 RGB 分通道）、低强度 scale≈2.4
// （最大采样偏移≈1.2px）+ 磨砂 blur 柔化 + 低饱和；绿色气泡背景模拟验证无色边。
// v4.8.0：干净高级磨砂玻璃（适度 blur+saturate、中性 tint、顶部镜面边、柔和阴影、
// 均匀环境光）；面板实色可读。
// v4.7.0：高级感精修——统一字阶/30px 控件高/分组发丝分隔线，按钮三级层级（主操作/次级/文本），
// 齿轮改 SVG 图标对齐，边框与阴影收细收柔，放大镜动效收敛为 subtle，面板圆角/间距统一。
// v4.6.4：沉浸光去热点——环境光改居中宽幅均匀低亮、不跟随指针，消除检查更新/设置处亮斑；
// v4.6.3：玻璃精修——苹果镜面边/自适应 tint/分层阴影+华为环境光晕跟随，面板实色可读；
// v4.6.1：查更新多路新鲜镜像+唯一清单名，CDN 缓存停旧版也能查到新版（UI 同 v4.6.0 去彩虹纹——单通道折射（删 RGB 色散/红蓝边缘光/彩色光晕/噪点），高级通透清玻璃；
// 「检查更新」与「更新」合并为一个按钮（检查更新→更新 vX→更新中 x%→更新完成）。
// v4.5.3：语音提速（默认 base 模型+按所选语种直转不自动识别+内存解码，目标总耗时3-5秒）+助手静默启动无窗口。
// v4.5.2：玻璃通透滑杆从工具栏收进「设置」齿轮按钮的玻璃弹出面板，工具栏更干净；滑杆+百分比自动记住。
// v4.5.1：去掉单独的更新进度卡，进度只显示在工具栏更新按钮里（更新中 x% + 按钮内填充条），失败只弹 toast。
// v4.5.0：发文语种改下拉选择（俄/英/乌兹别克/哈萨克/吉尔吉斯/塔吉克/土耳其/阿塞拜疆/阿拉伯/波斯/乌尔都/西/葡/法/德/中文，选择记住）；
// 更新后免刷新 WhatsApp——扩展重载后后台自动把新版 content/page-hook 重注入已打开的 WhatsApp 标签页，旧版先 teardown 清理，工具栏原地换新。
// v4.4.0：玻璃 UI（折射方案已于 v4.8.0 彻底移除）。
// v4.3.2：点更新立即同步弹出进度卡（去掉原生确认框、卡片内联强样式防透明/被盖、本地进度兜底、看门狗保活），旧助手也显示阶段/百分比/已等秒数。
// v4.3.1：检查更新必有反馈——手动点立即 toast，自动检查进行中也不再被静默吞掉；先查助手健康/版本，助手没开或旧版明确提示重启；助手更新后自动重启自己。
// v4.3.0：玻璃材质重做——通透滑杆大幅增强（alpha .95→.15/blur 4→48px/饱和联动，效果立竿见影）；去塑料感：多层折射高光+边缘光+内阴影+细噪点+环境光，选中态改半透玻璃非纯白塑料 pill。
// v4.2.0：自动更新可靠性——多 CDN 节点并行查清单取最高版+缓存绕过，打开页面/每5分钟/手动「检查更新」三路触发，结果 toast 明示。
// v4.1.0：UI 改极简中性磨砂玻璃 + 华为式沉浸光感（环境光晕/边缘折射高光）+ 苹果玻璃放大镜（按钮透镜鼓起/高光跟随指针）+ 玻璃通透感滑杆（实时调透明度/模糊并记住），黑白灰无绿色渐变，功能不变。
// v4.0.1：点「更新」显示液态玻璃进度卡（检查/下载 x/10 文件/百分比条/安装/重载倒计时，失败明确报错）；助手新增 /update/status。
// v4.0.0：UI 改 Apple 液态玻璃风（毛玻璃模糊/高光边缘/折射渐变/弹性动画，深浅主题），功能不变。
// v3.9.1：自动更新改走 jsDelivr 镜像（raw.githubusercontent 在国内 SSL 超时），旧 raw 配置自动迁移+双路回退。
// v3.9.0：语音助手后台运行——双击启动 bat 一次即可，无黑窗口、开机自启、单实例、日志写 helper.log；新增停止/状态 bat；助手没开时提示双击启动 bat。
// v3.8.0：自动更新——助手查固定网址的 version.json，有新版工具栏出「更新」按钮，点一下助手下载覆盖+备份，扩展自动重载（需先在 helper/update-source.json 配好固定更新网址）。
// v3.7.4：PI 卖家/买家 WhatsApp、邮箱明确为可填项目（标签标注可填、占位为空提示、不预填示例值，旧示例邮箱自动清除）；卖家填一次自动记住，买家随历史 PI 保存。
// v3.7.3：PI 主标题（及双语副标题）在页眉水平居中，所有生成语言一致；PDF/打印同步。
// v3.7.2：PI 页眉去掉左上角公司名/电话/WhatsApp 重复块，只留标题、金线、单号日期与下方卖家卡片；PDF/打印同步。
// v3.7.0：PI 生成语言可选（英文/俄文/英俄/中英/中俄），PDF/打印/摘要同步，偏好自动保存。
// v3.6.1：PI 卖家/买家联系方式拆分电话/WhatsApp/邮箱/地址，旧合并字段自动迁移。
// v3.6：PI PDF 高端版式（深墨+香槟金/卡片/斑马纹表/合计框）；v3.5：自动 PI（英俄双语 PDF/俄文摘要/产品图/历史）；v3.4：话术面板可单独关闭（×按钮/点面板外/Esc/再点「话术」）；多语音提速+准确率
// （捕获事件唤醒+快轮询、转写3并行、助手 small int8 beam1+门外贸俄文提示词预加载）。
// v3.3：常用话术库（预置门外贸话术，可自己增删改，点一下自动译成俄/英文填入输入框）
// 1) 外文文字（含自己发的绿气泡）-> 气泡下显示中文  2) 输入中文 -> 一键译成俄文/英文替换输入框（不自动发送）
// 3) 语音 -> 本地助手(127.0.0.1:8765)开着时自动转写+翻译；没开时一行小提示，也可点“译语音”
// v2.3 根因修复：抽取前克隆行并剥掉一切译文块(自家/别家以“译：”开头的节点)，绝不把译文再译；
// 每行最多一个译文块、dataset.dfyDone 标记后同hash永不重请求；自己消息多信号判定
// (data-id/message-out/对齐/气泡祖先链绿底/已读勾/左右几何)任一命中即跳过并清译文；
// 含“中文翻译：”或以中文为主的消息不译；文本规范化后作缓存key防措辞漂移；只扫视口附近行。
// v2.4：带引用回复的消息，译文改挂引用框外的正文下，不再被引用区截断隐藏。
// v2.5：仅 UI 优化。
// v2.6：Lexical 输入框多策略替换+回读校验（失败不谎报已译）；工具栏改紧凑单行可收起，状态改小 toast。
// v2.7：语音抓取改页面世界钩子（MAIN world hook createObjectURL/play/Audio + postMessage 取音频），
// 助手加 /health 预检与明确启动提示，抓到音频但助手没开时给下载兜底。
(function () {
  'use strict';
  const DFY_VERSION = '5.6.9';
  if (window.__dfyWaTranslateVersion === DFY_VERSION) return; // 同版重复注入不叠加
  // 免刷新更新：新版注入前先让旧版 teardown（停观察器/定时器/监听、删旧 UI），
  // 旧版没有 teardown 时兜底删节点+清守卫（后台注入前也会先清一遍）。
  if (typeof window.__dfyWaTranslateCleanup === 'function') {
    try { window.__dfyWaTranslateCleanup(); } catch (e) { /* ignore */ }
  }
  window.__dfyWaTranslateVersion = DFY_VERSION;
  window.__dfyWaTranslateV31 = true;
  ['dfy-toolbar','dfy-phrases','dfy-pi','dfy-customers','dfy-toast','dfy-update-progress','dfy-style','dfy-glass-svg']
    .forEach((id) => { const n = document.getElementById(id); if (n) n.remove(); });
  document.documentElement.classList.remove('dfy-refract');
  const dfyDisposers = []; // teardown 注册表：更新重注入时逐个停掉
  const dfyOnDispose = (fn) => { dfyDisposers.push(fn); };
  // v5.0.1 代际令牌（DOM 共享，跨 isolated world/孤儿脚本都看得见）：
  // 扩展重载后旧 content 成孤儿，window 守卫在旧世界里新版看不见，旧版
  // 定时扫描会重建旧工具栏/把新按钮重绘成「更新 v旧版」——更新提示循环根因。
  const DFY_GEN = DFY_VERSION + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  try { document.documentElement.dataset.dfyGen = DFY_GEN; } catch (e) {}
  let dfyDead = false;
  const dfyAlive = () => {
    if (dfyDead) return false;
    try {
      const g = document.documentElement.dataset.dfyGen;
      if (g && g !== DFY_GEN) { // 已有新版接管：自 teardown，永不再碰 UI
        dfyDead = true;
        dfyDisposers.splice(0).reverse().forEach((fn) => { try { fn(); } catch (e) {} });
        return false;
      }
    } catch (e) {}
    return true;
  };

  // ---------- v2.5 UI 样式（仅外观；动画只用 opacity，不引起布局跳动） ----------
  const DFY_CSS = `
  /* ===== v4.1 极简中性磨砂玻璃：黑白灰、无彩色渐变、细边框、柔和阴影 ===== */
  @keyframes dfyFadeIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes dfyGlassIn {
    from { opacity: 0; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }
  /* 华为式沉浸光：环境光晕缓慢呼吸（极低饱和蓝灰/暖白，不抢眼） */
  @keyframes dfyHalo { from { opacity:.55; } to { opacity:1; } }
  #dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-toast,#dfy-toolbar .dfy-settings-pop{
    -webkit-backdrop-filter: blur(var(--dfy-blur,26px)) saturate(var(--dfy-sat,115%)) brightness(var(--dfy-bright,1.04));
    backdrop-filter: blur(var(--dfy-blur,26px)) saturate(var(--dfy-sat,115%)) brightness(var(--dfy-bright,1.04));
  }
  /* ---------- 工具栏 ---------- */
  #dfy-toolbar{
    --dfy-text:#f5f5f7; --dfy-sub:#a1a1a6;
    --dfy-seg-bg:rgba(255,255,255,.08);
    --dfy-hover:rgba(255,255,255,.10);
    --dfy-line:rgba(255,255,255,.14);
    --dfy-inv-bg:linear-gradient(180deg, rgba(255,255,255,.96), rgba(232,236,244,.78) 52%, rgba(205,213,228,.72)); --dfy-inv-text:#17181c;
    position:fixed; z-index:9999; display:flex; gap:4px; align-items:center;
    box-sizing:border-box; height:40px; max-height:40px; width:auto; max-width:min(calc(100vw - 16px),860px); flex-wrap:nowrap; overflow:visible;
    padding:4px 6px; font-size:12px; line-height:1; color:var(--dfy-text);
    background:
      radial-gradient(120% 190% at 12% -40%, rgba(255,255,255,calc(.16 + var(--dfy-glass-t,.55)*.20)), rgba(255,255,255,0) 52%),
      radial-gradient(90% 170% at 88% 130%, rgba(255,255,255,calc(.05 + var(--dfy-glass-t,.55)*.13)), rgba(255,255,255,0) 58%),
      linear-gradient(180deg, rgba(255,255,255,calc(.07 + var(--dfy-glass-t,.55)*.10)), rgba(255,255,255,.015) 42%, rgba(0,0,0,.10) 100%),
      rgba(24,24,27,var(--dfy-alpha,.55));
    border:1px solid rgba(255,255,255,calc(.10 + var(--dfy-glass-t,.55)*.22));
    border-radius:999px;
    text-shadow:0 1px 8px rgba(0,0,0,.45);
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,calc(.22 + var(--dfy-glass-t,.55)*.38)),
      inset 0 -1px 0 rgba(0,0,0,.35),
      inset 1px 0 0 rgba(255,255,255,.10),
      inset -1px 0 0 rgba(190,205,255,.12),
      inset 0 -10px 18px rgba(0,0,0,.22),
      inset 0 8px 16px rgba(255,255,255,.05),
      0 10px 34px rgba(0,0,0,.34),
      0 2px 8px rgba(0,0,0,.22),
      0 0 48px rgba(0,0,0,calc(.06 + var(--dfy-glass-t,.55)*.16));
    font-family:inherit; animation:dfyGlassIn .25s ease-out;
  }
  #dfy-toolbar::before{
    content:""; position:absolute; inset:-16px -8px; z-index:-1; pointer-events:none;
    border-radius:999px; filter:blur(18px);
    background:
      radial-gradient(55% 120% at 22% 50%, rgba(255,255,255,.30), rgba(255,255,255,0) 70%),
      radial-gradient(50% 120% at 78% 50%, rgba(255,255,255,.20), rgba(255,255,255,0) 70%);
    animation:dfyHalo 6s ease-in-out infinite alternate;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    --dfy-text:#1d1d1f; --dfy-sub:#6e6e73;
    --dfy-seg-bg:rgba(0,0,0,.06);
    --dfy-hover:rgba(0,0,0,.06);
    --dfy-line:rgba(0,0,0,.09);
    --dfy-inv-bg:linear-gradient(180deg, rgba(58,60,66,.92), rgba(24,24,28,.88) 52%, rgba(10,10,13,.90)); --dfy-inv-text:#f5f5f7;
    background:
      radial-gradient(120% 190% at 12% -40%, rgba(255,255,255,calc(.35 + var(--dfy-glass-t,.55)*.45)), rgba(255,255,255,0) 52%),
      radial-gradient(90% 170% at 88% 130%, rgba(255,255,255,calc(.06 + var(--dfy-glass-t,.55)*.16)), rgba(255,255,255,0) 58%),
      linear-gradient(180deg, rgba(255,255,255,calc(.22 + var(--dfy-glass-t,.55)*.30)), rgba(255,255,255,.04) 42%, rgba(0,0,0,.10) 100%),
      rgba(248,248,250,var(--dfy-alpha-l,.58));
    border-color:rgba(255,255,255,calc(.35 + var(--dfy-glass-t,.55)*.45));
    text-shadow:0 1px 6px rgba(255,255,255,.55);
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.95),
      inset 0 -1px 0 rgba(0,0,0,.18),
      inset 1px 0 0 rgba(255,255,255,.55),
      inset -1px 0 0 rgba(0,0,0,.25),
      inset 0 -10px 18px rgba(0,0,0,.12),
      0 10px 34px rgba(30,40,70,.16),
      0 2px 8px rgba(30,40,70,.10),
      0 0 48px rgba(0,0,0,calc(.08 + var(--dfy-glass-t,.55)*.20));
  }
  #dfy-toolbar button{ -webkit-tap-highlight-color:transparent; }
  #dfy-toolbar .dfy-seg{
    display:inline-flex; flex:none; padding:3px; gap:2px; border-radius:999px;
    background:linear-gradient(180deg, rgba(0,0,0,.16), rgba(255,255,255,.05));
    box-shadow:inset 0 1px 4px rgba(0,0,0,.28), inset 0 -1px 0 rgba(255,255,255,.14);
  }
  #dfy-toolbar .dfy-seg button{
    appearance:none; border:none; background:transparent; color:var(--dfy-sub);
    padding:5px 11px; border-radius:999px; font-size:12px; font-weight:500;
    cursor:pointer; white-space:nowrap; font-family:inherit;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-toolbar .dfy-seg button:hover{ color:var(--dfy-text); background:var(--dfy-hover); }
  #dfy-toolbar .dfy-seg button:active{ transform:scale(.97); }
  #dfy-toolbar .dfy-seg button.dfy-active{
    background:var(--dfy-inv-bg); color:var(--dfy-inv-text); font-weight:600;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.95), inset 0 -6px 10px rgba(0,0,0,.22), inset 1px 0 0 rgba(255,255,255,.5), 0 3px 14px rgba(0,0,0,.28), 0 0 18px rgba(255,255,255,.28); text-shadow:none;
  }
  /* 发文语种下拉（v4.5）：玻璃菜单浮在工具栏上方 */
  #dfy-toolbar .dfy-lang-wrap{ position:relative; flex:none; }
  #dfy-toolbar .dfy-lang-btn{
    appearance:none; border:none; cursor:pointer; white-space:nowrap; font-family:inherit;
    display:inline-flex; align-items:center; gap:5px; padding:7px 12px; border-radius:999px;
    background:var(--dfy-inv-bg); color:var(--dfy-inv-text); font-size:12px; font-weight:600;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.95), inset 0 -6px 10px rgba(0,0,0,.22), 0 3px 14px rgba(0,0,0,.28);
    transition:opacity .18s ease, transform .12s ease;
  }
  #dfy-toolbar .dfy-lang-btn:hover{ opacity:.9; }
  #dfy-toolbar .dfy-lang-btn .dfy-lang-caret{ font-size:9px; opacity:.65; transition:transform .2s ease; }
  #dfy-toolbar .dfy-lang-wrap.dfy-open .dfy-lang-caret{ transform:rotate(180deg); }
  #dfy-toolbar .dfy-lang-menu{
    position:absolute; left:0; bottom:calc(100% + 10px); z-index:10001;
    display:none; grid-template-columns:1fr 1fr; gap:2px; width:236px; max-height:288px; overflow:auto;
    padding:6px; border-radius:18px; box-sizing:border-box;
    background:rgba(28,28,30,.92); color:#f5f5f7; border:1px solid rgba(255,255,255,.20);
    box-shadow:0 18px 50px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.25);
    -webkit-backdrop-filter:blur(22px) saturate(115%); backdrop-filter:blur(22px) saturate(115%);
    animation:dfyGlassIn .18s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-menu{
    background:rgba(250,250,252,.94); color:#1d1d1f; border-color:rgba(0,0,0,.12);
    box-shadow:0 18px 50px rgba(0,0,0,.25), inset 0 1px 0 rgba(255,255,255,.9);
  }
  #dfy-toolbar .dfy-lang-wrap.dfy-open .dfy-lang-menu{ display:grid; }
  #dfy-toolbar .dfy-lang-opt{
    appearance:none; border:none; background:transparent; color:inherit; cursor:pointer;
    padding:8px 10px; border-radius:12px; font-size:12.5px; font-family:inherit; text-align:left;
    white-space:nowrap; transition:background .15s ease;
  }
  #dfy-toolbar .dfy-lang-opt:hover{ background:rgba(127,127,127,.20); }
  #dfy-toolbar .dfy-lang-opt.dfy-active{ background:var(--dfy-inv-bg); color:var(--dfy-inv-text); font-weight:600; }
  #dfy-toolbar.dfy-collapsed .dfy-lang-wrap{ display:none; }
  #dfy-toolbar .dfy-go{
    appearance:none; flex:none; display:inline-flex; align-items:center; gap:6px;
    border:none; background:var(--dfy-inv-bg); color:var(--dfy-inv-text);
    padding:7px 13px; border-radius:999px;
    font-size:12px; font-weight:600; cursor:pointer; white-space:nowrap; font-family:inherit;
    transition:opacity .18s ease, transform .12s ease;
  }
  #dfy-toolbar .dfy-go:hover{ opacity:.88; }
  #dfy-toolbar .dfy-go:active{ transform:scale(.97); }
  #dfy-toolbar .dfy-go:disabled{ opacity:.45; cursor:default; transform:none; }
  #dfy-toolbar .dfy-go svg{ width:14px; height:14px; flex:none; }
  #dfy-toolbar .dfy-mic-btn{
    appearance:none; flex:none; display:inline-flex; align-items:center; gap:5px;
    border:1px solid var(--dfy-line); background:transparent; color:var(--dfy-text);
    padding:6px 11px; border-radius:999px; font-size:12px; font-weight:600;
    cursor:pointer; white-space:nowrap; font-family:inherit; user-select:none; -webkit-user-select:none;
    transition:background .18s ease, color .18s ease, transform .12s ease;
  }
  #dfy-toolbar .dfy-mic-btn:hover{ background:var(--dfy-hover); }
  #dfy-toolbar .dfy-mic-btn:active{ transform:scale(.97); }
  #dfy-toolbar .dfy-mic-btn svg{ width:13px; height:13px; flex:none; }
  #dfy-toolbar .dfy-mic-btn .dfy-mic-dot{ width:7px; height:7px; border-radius:50%; flex:none; background:transparent; }
  #dfy-toolbar .dfy-mic-btn.dfy-recording{ background:#c0392b; border-color:transparent; color:#fff; }
  #dfy-toolbar .dfy-mic-btn.dfy-recording .dfy-mic-dot{ background:#fff; animation:dfy-mic-pulse 1s ease-in-out infinite; }
  #dfy-toolbar .dfy-mic-btn:disabled{ opacity:.55; cursor:default; transform:none; }
  @keyframes dfy-mic-pulse{ 0%,100%{ opacity:1; } 50%{ opacity:.25; } }
  #dfy-toolbar.dfy-collapsed .dfy-mic-btn{ display:none; }
  #dfy-toolbar .dfy-min{
    appearance:none; flex:none; border:none; background:transparent; color:var(--dfy-sub);
    width:26px; height:26px; border-radius:999px; font-size:14px; line-height:1;
    cursor:pointer; font-family:inherit; padding:0; transition:background .18s ease, color .18s ease;
  }
  #dfy-toolbar .dfy-min:hover{ background:var(--dfy-hover); color:var(--dfy-text); }
  #dfy-toolbar.dfy-collapsed .dfy-seg,#dfy-toolbar.dfy-collapsed .dfy-go{ display:none; }
  /* v5.6.3 最小化=「译」悬浮球：只剩一个圆球，可拖动（touch-action 关掉触摸滚动抢手势） */
  #dfy-toolbar.dfy-collapsed{
    padding:4px; cursor:grab; touch-action:none;
    user-select:none; -webkit-user-select:none;
  }
  #dfy-toolbar.dfy-collapsed .dfy-min{
    width:32px; height:32px; margin-left:0; font-size:15px; font-weight:600;
    color:var(--dfy-text); cursor:grab; touch-action:none;
  }
  #dfy-toolbar.dfy-dragging,#dfy-toolbar.dfy-dragging .dfy-min{ cursor:grabbing; }
  #dfy-toolbar.dfy-dragging{ animation:none; }
  /* 球拖到屏幕上半部展开时，语种/设置菜单改向下开，不出屏幕 */
  #dfy-toolbar.dfy-open-down .dfy-lang-menu{ bottom:auto; top:calc(100% + 10px); }
  #dfy-toolbar.dfy-open-down .dfy-settings-pop{ bottom:auto; top:calc(100% + 10px); }
  #dfy-toolbar .dfy-auto{
    appearance:none; flex:none; display:inline-flex; align-items:center; gap:5px;
    border:none; background:transparent; color:var(--dfy-sub);
    padding:5px 8px; border-radius:999px; font-size:12px; font-weight:500;
    cursor:pointer; white-space:nowrap; font-family:inherit;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-toolbar .dfy-auto:hover{ background:var(--dfy-hover); }
  #dfy-toolbar .dfy-auto:active{ transform:scale(.97); }
  #dfy-toolbar .dfy-auto .dfy-dot{
    width:7px; height:7px; border-radius:50%; flex:none;
    background:transparent; box-shadow:inset 0 0 0 1.5px var(--dfy-sub);
    transition:background .18s ease, box-shadow .18s ease;
  }
  #dfy-toolbar .dfy-auto.dfy-on{ color:var(--dfy-text); }
  #dfy-toolbar .dfy-auto.dfy-on .dfy-dot{
    background:var(--dfy-text); box-shadow:none;
  }
  #dfy-toolbar.dfy-collapsed .dfy-auto{ display:none; }
  #dfy-toolbar .dfy-phrase-btn,#dfy-toolbar .dfy-pi-btn{
    appearance:none; flex:none; border:1px solid var(--dfy-line);
    background:transparent; color:var(--dfy-text);
    padding:6px 12px; border-radius:999px; font-size:12px; font-weight:500;
    cursor:pointer; white-space:nowrap; font-family:inherit;
    transition:background .18s ease, color .18s ease, transform .12s ease;
  }
  #dfy-toolbar .dfy-phrase-btn:hover,#dfy-toolbar .dfy-pi-btn:hover{ background:var(--dfy-hover); }
  #dfy-toolbar .dfy-phrase-btn.dfy-open,#dfy-toolbar .dfy-pi-btn.dfy-open{
    background:var(--dfy-inv-bg); color:var(--dfy-inv-text); border-color:transparent; font-weight:600;
  }
  #dfy-toolbar .dfy-phrase-btn:active,#dfy-toolbar .dfy-pi-btn:active{ transform:scale(.97); }
  #dfy-toolbar.dfy-collapsed .dfy-phrase-btn,#dfy-toolbar.dfy-collapsed .dfy-pi-btn{ display:none; }
  #dfy-toolbar .dfy-update-btn{
    appearance:none; flex:none; display:inline-flex; align-items:center; gap:6px;
    border:1px solid transparent; background:transparent; color:var(--dfy-sub);
    border-radius:999px; padding:6px 12px; font-size:12px; font-weight:600;
    cursor:pointer; white-space:nowrap; font-family:inherit;
    transition:opacity .18s ease, transform .12s ease;
  }
  #dfy-toolbar .dfy-update-btn::before{
    content:""; width:7px; height:7px; border-radius:50%; background:transparent; flex:none;
    box-shadow:inset 0 0 0 1.5px var(--dfy-sub); transition:background .18s ease, box-shadow .18s ease;
  }
  #dfy-toolbar .dfy-update-btn.dfy-has-new{
    background:var(--dfy-inv-bg); color:var(--dfy-inv-text); font-weight:600;
  }
  #dfy-toolbar .dfy-update-btn.dfy-has-new::before{
    background:#e8a33d; box-shadow:none;
  }
  #dfy-toolbar .dfy-update-btn.dfy-checking{ color:var(--dfy-text); }
  #dfy-toolbar .dfy-update-btn:hover{ opacity:.88; }
  #dfy-toolbar .dfy-update-btn:active{ transform:scale(.97); }
  #dfy-toolbar .dfy-update-btn:disabled{ opacity:.5; cursor:default; transform:none; }
  /* v4.5.1 更新进度只在按钮里：橙色填充条从左往右涨，文字居上层 */
  #dfy-toolbar .dfy-update-btn{ position:relative; overflow:hidden; isolation:isolate; }
  #dfy-toolbar .dfy-update-btn::before{ position:relative; z-index:1; }
  #dfy-toolbar .dfy-update-btn .dfy-upd-fillbar{
    position:absolute; left:0; top:0; bottom:0; width:var(--dfy-upd-pct,0%);
    background:linear-gradient(90deg, rgba(245,166,35,.55), rgba(245,166,35,.85));
    border-radius:inherit; pointer-events:none; z-index:0;
    transition:width .35s ease;
  }
  #dfy-toolbar .dfy-update-btn .dfy-upd-label{
    position:relative; z-index:1; font-variant-numeric:tabular-nums; white-space:nowrap;
  }
  #dfy-toolbar .dfy-update-btn.dfy-updating{ opacity:1; cursor:default; }
  #dfy-toolbar .dfy-update-btn.dfy-updating:disabled{ opacity:1; }
  /* 苹果玻璃放大镜：透镜鼓起（JS 按指针距离缩放）+ 镜面高光跟随指针 + 弹簧回弹 */
  #dfy-toolbar > button, #dfy-toolbar .dfy-seg button{
    position:relative; overflow:hidden; transform-origin:center 60%;
    transition:transform .38s cubic-bezier(.34,1.56,.64,1),
      background .18s ease, color .18s ease, opacity .18s ease, box-shadow .25s ease;
  }
  #dfy-toolbar > button::after, #dfy-toolbar .dfy-seg button::after{
    content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none;
    background:radial-gradient(64px circle at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.50), rgba(255,255,255,.14) 42%, rgba(255,255,255,0) 68%);
    opacity:0; transition:opacity .22s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] > button::after,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-seg button::after{
    background:radial-gradient(64px circle at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.85), rgba(255,255,255,.25) 42%, rgba(255,255,255,0) 68%);
  }
  #dfy-toolbar > button:hover::after, #dfy-toolbar .dfy-seg button:hover::after{ opacity:1; }
  #dfy-toolbar > button:hover, #dfy-toolbar .dfy-seg button:hover{
    box-shadow:inset 0 1px 0 rgba(255,255,255,.45), inset 0 -6px 12px rgba(255,255,255,.18),
      0 6px 18px rgba(0,0,0,.20), 0 0 20px rgba(255,255,255,.32);
    z-index:2;
  }
  #dfy-toolbar > button:active, #dfy-toolbar .dfy-seg button:active{
    transform:scale(.93) !important;
    transition:transform .16s cubic-bezier(.34,1.56,.64,1);
  }
  /* 设置按钮 + 玻璃通透感弹出面板（v4.5.2：滑杆不再占工具栏） */
  #dfy-toolbar .dfy-settings-wrap{ position:relative; flex:none; }
  #dfy-toolbar .dfy-settings-btn{
    appearance:none; flex:none; display:inline-flex; align-items:center; justify-content:center;
    width:30px; height:28px; padding:0; border:1px solid var(--dfy-line); border-radius:999px;
    background:rgba(255,255,255,.06); color:var(--dfy-text); cursor:pointer; font-family:inherit;
    font-size:15px; line-height:1;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28), inset 0 -6px 10px rgba(0,0,0,.10);
    transition:background .18s ease, color .18s ease, transform .12s ease;
  }
  #dfy-toolbar .dfy-settings-btn:hover{ background:var(--dfy-hover); }
  #dfy-toolbar .dfy-settings-btn:active{ transform:scale(.97); }
  #dfy-toolbar .dfy-settings-wrap.dfy-open .dfy-settings-btn{
    background:var(--dfy-inv-bg); color:var(--dfy-inv-text); border-color:transparent;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-settings-btn{
    background:rgba(255,255,255,.28); border-color:rgba(0,0,0,.10);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.85), inset 0 -6px 10px rgba(0,0,0,.10);
  }
  #dfy-toolbar .dfy-settings-pop{
    position:absolute; right:0; bottom:calc(100% + 10px); z-index:10001;
    display:none; width:272px; max-width:calc(100vw - 24px); box-sizing:border-box;
    padding:14px 16px 12px; border-radius:20px; color:var(--dfy-text); text-shadow:none;
    background:
      radial-gradient(120% 90% at 15% 0%, rgba(255,255,255,calc(.08 + var(--dfy-glass-t,.55)*.14)), rgba(255,255,255,0) 60%),
      linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,0) 34%),
      rgba(26,26,30,calc(var(--dfy-alpha,.42)*.82 + .18));
    border:1px solid rgba(255,255,255,calc(.18 + var(--dfy-glass-t,.55)*.20));
    box-shadow:
      inset 0 1.5px 0 rgba(255,255,255,calc(.38 + var(--dfy-glass-t,.55)*.38)),
      inset 1px 0 0 rgba(255,255,255,.12), inset -1px 0 0 rgba(255,255,255,.16),
      inset 0 -14px 24px rgba(0,0,0,.14),
      0 18px 50px rgba(0,0,0,.42), 0 0 42px rgba(0,0,0,.14);
    animation:dfyGlassIn .18s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-settings-pop{
    background:
      radial-gradient(120% 90% at 15% 0%, rgba(255,255,255,calc(.28 + var(--dfy-glass-t,.55)*.36)), rgba(255,255,255,0) 60%),
      linear-gradient(180deg, rgba(255,255,255,.22), rgba(255,255,255,0) 34%),
      rgba(246,246,249,calc(var(--dfy-alpha-l,.45)*.82 + .18));
    border-color:rgba(255,255,255,calc(.45 + var(--dfy-glass-t,.55)*.40));
    box-shadow:
      inset 0 1.5px 0 rgba(255,255,255,.95),
      inset 1px 0 0 rgba(255,255,255,.10), inset -1px 0 0 rgba(255,255,255,.14),
      0 18px 50px rgba(30,40,70,.22), 0 0 42px rgba(0,0,0,.16);
  }
  #dfy-toolbar .dfy-settings-wrap.dfy-open .dfy-settings-pop{ display:block; }
  #dfy-toolbar .dfy-settings-head{
    display:flex; align-items:center; justify-content:space-between; gap:12px;
    margin-bottom:13px; font-size:13px; font-weight:600; line-height:1.2;
  }
  #dfy-toolbar .dfy-settings-pct{
    min-width:42px; box-sizing:border-box; padding:3px 8px; border-radius:999px; text-align:center;
    background:rgba(127,127,127,.18); color:var(--dfy-text); font-size:11px; font-weight:600;
    font-variant-numeric:tabular-nums;
  }
  #dfy-toolbar .dfy-settings-hint{ margin-top:8px; color:var(--dfy-sub); font-size:11px; line-height:1.35; }
  #dfy-toolbar .dfy-groq-ctl{ margin-top:14px; padding-top:12px; border-top:1px solid var(--dfy-line); color:var(--dfy-text); font-size:12px; }
  #dfy-toolbar .dfy-groq-ctl > span{ display:block; margin-bottom:8px; font-weight:500; }
  #dfy-toolbar .dfy-groq-row{ display:flex; gap:6px; }
  #dfy-toolbar .dfy-groq-input{
    flex:1; min-width:0; box-sizing:border-box; height:30px; padding:0 9px;
    border:1px solid var(--dfy-line); border-radius:9px; outline:none;
    background:rgba(127,127,127,.14); color:var(--dfy-text);
    font-family:inherit; font-size:12px;
  }
  #dfy-toolbar .dfy-groq-input::placeholder{ color:var(--dfy-sub); }
  #dfy-toolbar .dfy-groq-btn{
    flex:none; height:30px; padding:0 11px; border:1px solid var(--dfy-line);
    border-radius:9px; background:rgba(255,255,255,.10); color:var(--dfy-text);
    font-family:inherit; font-size:12px; font-weight:600; cursor:pointer;
  }
  #dfy-toolbar .dfy-groq-btn:hover{ background:var(--dfy-hover); }
  #dfy-toolbar .dfy-groq-btn:disabled{ opacity:.55; cursor:default; }
  #dfy-toolbar .dfy-groq-btn:disabled:hover{ background:rgba(255,255,255,.10); }
  #dfy-toolbar .dfy-groq-status{ margin-top:8px; color:var(--dfy-sub); font-size:11px; line-height:1.4; }
  #dfy-toolbar .dfy-groq-status a{ color:var(--dfy-accent,#1faa59); text-decoration:underline; }
  #dfy-toolbar .dfy-min{ flex:none; margin-left:2px; }
  #dfy-toolbar .dfy-update-btn{
    flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis;
  }
  @media (max-width:1180px){
    #dfy-toolbar{ gap:2px; padding:4px; }
    #dfy-toolbar .dfy-seg button,#dfy-toolbar .dfy-lang-btn{ padding:5px 8px; }
    #dfy-toolbar .dfy-go{ padding:7px 9px; }
    #dfy-toolbar .dfy-auto{ padding:5px 5px; }
    #dfy-toolbar .dfy-phrase-btn,#dfy-toolbar .dfy-pi-btn{ padding:6px 8px; }
    #dfy-toolbar .dfy-update-btn{ padding:6px 8px; }
    }
  @media (max-width:900px){
    }
  #dfy-toolbar.dfy-collapsed .dfy-settings-wrap,#dfy-toolbar.dfy-collapsed .dfy-update-btn{ display:none; }
  /* ---------- toast ---------- */
  #dfy-toast{
    position:fixed; z-index:10000; max-width:min(92vw,420px); box-sizing:border-box;
    padding:8px 15px; border-radius:999px; font-size:12px; line-height:1.4; color:#f5f5f7;
    background:
      linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,0) 55%),
      rgba(24,24,27,calc(var(--dfy-alpha,.55)*.88 + .06));
    border:1px solid rgba(255,255,255,.14);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.26), 0 8px 28px rgba(0,0,0,.28),
      0 0 36px rgba(0,0,0,.16);
    pointer-events:none; opacity:0; transform:translateY(4px);
    transition:opacity .22s ease, transform .22s ease;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
  }
  #dfy-toast.dfy-show{ opacity:1; transform:translateY(0); }
  /* ---------- 译文块 / 语音 ---------- */
  .dfy-translation{
    margin-top:6px; padding:8px 11px 9px;
    background:
      radial-gradient(110% 160% at 8% -30%, rgba(255,255,255,.16), rgba(255,255,255,0) 55%),
      linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.01) 45%, rgba(0,0,0,.08)),
      rgba(127,127,127,.12);
    border:1px solid rgba(255,255,255,.16);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28), inset 0 -8px 14px rgba(0,0,0,.14), inset 1px 0 0 rgba(255,255,255,.08), 0 4px 16px rgba(0,0,0,.12);
    border-radius:12px; font-size:13px; line-height:1.5; color:inherit;
    white-space:pre-wrap; overflow-anchor:none;
    animation:dfyFadeIn .22s ease-out;
  }
  .dfy-translation[data-dfy-theme="light"]{
    background:rgba(0,0,0,.045);
    border-color:rgba(0,0,0,.07);
  }
  .dfy-voice-wrap{ margin:6px 8px 2px; animation:dfyFadeIn .22s ease-out; }
  .dfy-retranslate{ display:inline-block; vertical-align:1px; margin-left:8px; padding:0 7px;
    border:1px solid rgba(127,127,127,.35); border-radius:999px; background:transparent;
    color:inherit; opacity:0; pointer-events:none; font-size:10px; line-height:1.7; cursor:pointer;
    transition:opacity .15s ease; }
  .dfy-translation:hover .dfy-retranslate,.dfy-voice-wrap:hover .dfy-retranslate,
  .dfy-translation.dfy-show-redo .dfy-retranslate,.dfy-voice-wrap.dfy-show-redo .dfy-retranslate,
  .dfy-retranslate:focus-visible{ opacity:.65; pointer-events:auto; }
  .dfy-retranslate:hover{ opacity:1; background:rgba(127,127,127,.18); }
  .dfy-retranslate:disabled{ opacity:.4; cursor:default; }
  #dfy-toolbar .dfy-gloss-list{ margin-top:6px; display:flex; flex-direction:column; gap:4px; }
  #dfy-toolbar .dfy-gloss-item{ display:flex; align-items:center; gap:6px; font-size:12px; }
  #dfy-toolbar .dfy-gloss-item span{ flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .dfy-voice-btn{
    appearance:none; display:inline-flex; align-items:center; gap:6px;
    padding:5px 12px; border:1px solid rgba(127,127,127,.30); border-radius:999px;
    background:rgba(127,127,127,.14);
    color:inherit; font-size:12px; font-weight:500; cursor:pointer; font-family:inherit;
    -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px);
    transition:background .18s ease, transform .12s ease;
  }
  .dfy-voice-btn:hover{ background:rgba(127,127,127,.24); }
  .dfy-voice-btn:active{ transform:scale(.97); }
  .dfy-voice-btn:disabled{ opacity:.5; cursor:default; transform:none; }
  .dfy-voice-btn svg{ width:14px; height:14px; flex:none; opacity:.75; }
  .dfy-voice-out{
    font-size:13px; line-height:1.5; white-space:pre-wrap; margin-top:6px;
    padding:8px 11px; border-radius:12px;
    background:rgba(127,127,127,.14);
    border:1px solid rgba(127,127,127,.22);
    animation:dfyFadeIn .22s ease-out;
  }
  .dfy-voice-out:empty{ display:none; }
  body.dfy-auto-off .dfy-translation{ display:none !important; }
  body.dfy-mine-off .dfy-translation[data-dfy-mine="1"]{ display:none !important; }
  .dfy-voice-out.dfy-compact{ font-size:12px; line-height:1.4; padding:5px 10px; margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; border-radius:999px; }
  /* ---------- 面板（话术 / PI 共用变量） ---------- */
  #dfy-phrases,#dfy-pi{
    --dfy-p-text:#f5f5f7; --dfy-p-sub:#a1a1a6;
    --dfy-p-item:rgba(255,255,255,.05);
    --dfy-p-item-hover:rgba(255,255,255,.10);
    --dfy-p-input:rgba(255,255,255,.07);
    --dfy-p-line:rgba(255,255,255,.12); --dfy-p-border:var(--dfy-p-line);
    --dfy-p-focus:rgba(255,255,255,.42);
    --dfy-p-inv-bg:linear-gradient(180deg, rgba(255,255,255,.96), rgba(232,236,244,.80) 52%, rgba(205,213,228,.74)); --dfy-p-inv-text:#17181c;
    position:fixed; z-index:9998; display:none; flex-direction:column; box-sizing:border-box;
    background:
      radial-gradient(120% 60% at 18% 0%, rgba(255,255,255,calc(.06 + var(--dfy-glass-t,.55)*.14)), rgba(255,255,255,0) 60%),
      radial-gradient(100% 55% at 88% 0%, rgba(242,216,182,.08), rgba(242,216,182,0) 60%),
      linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,0) 32%),
      rgba(24,24,27,calc(var(--dfy-alpha,.55)*.92 + .04));
    border:1px solid var(--dfy-p-line); border-radius:20px;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,calc(.20 + var(--dfy-glass-t,.55)*.35)),
      inset 0 -1px 0 rgba(0,0,0,.35),
      inset 1px 0 0 rgba(255,255,255,.09),
      inset -1px 0 0 rgba(190,205,255,.11),
      inset 0 -18px 32px rgba(0,0,0,.20),
      0 18px 52px rgba(0,0,0,.36),
      0 0 64px rgba(0,0,0,calc(.06 + var(--dfy-glass-t,.55)*.16));
    color:var(--dfy-p-text); font-size:13px; font-family:inherit;
    animation:dfyGlassIn .25s ease-out; overflow:hidden;
  }
  #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"]{
    --dfy-p-text:#1d1d1f; --dfy-p-sub:#6e6e73;
    --dfy-p-item:rgba(0,0,0,.035);
    --dfy-p-item-hover:rgba(0,0,0,.07);
    --dfy-p-input:rgba(0,0,0,.045);
    --dfy-p-line:rgba(0,0,0,.09);
    --dfy-p-focus:rgba(0,0,0,.38);
    --dfy-p-inv-bg:linear-gradient(180deg, rgba(58,60,66,.92), rgba(24,24,28,.88) 52%, rgba(10,10,13,.90)); --dfy-p-inv-text:#f5f5f7;
    background:
      radial-gradient(120% 60% at 18% 0%, rgba(255,255,255,calc(.08 + var(--dfy-glass-t,.55)*.18)), rgba(255,255,255,0) 60%),
      radial-gradient(100% 55% at 88% 0%, rgba(255,255,255,.14), rgba(255,255,255,0) 60%),
      linear-gradient(180deg, rgba(255,255,255,.5), rgba(255,255,255,0) 32%),
      rgba(248,248,250,calc(var(--dfy-alpha-l,.58)*.92 + .04));
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.95),
      0 16px 48px rgba(0,0,0,.14),
      0 0 64px rgba(0,0,0,.24);
  }
  #dfy-phrases{ width:min(92vw,430px); max-height:min(62vh,520px); }
  #dfy-pi{ width:min(94vw,560px); max-height:min(78vh,720px); }
  #dfy-phrases.dfy-show,#dfy-pi.dfy-show{ display:flex; }
  #dfy-phrases .dfy-p-list::-webkit-scrollbar,#dfy-pi .dfy-pi-scroll::-webkit-scrollbar,
  #dfy-pi .dfy-pi-history::-webkit-scrollbar{ width:6px; }
  #dfy-phrases .dfy-p-list::-webkit-scrollbar-thumb,#dfy-pi .dfy-pi-scroll::-webkit-scrollbar-thumb,
  #dfy-pi .dfy-pi-history::-webkit-scrollbar-thumb{
    background:rgba(127,127,127,.40); border-radius:999px;
  }
  #dfy-phrases .dfy-p-head{
    display:flex; align-items:center; gap:8px; padding:13px 14px 8px; flex:none;
  }
  #dfy-phrases .dfy-p-title{ font-weight:600; font-size:14px; flex:none; }
  #dfy-phrases .dfy-p-search{
    flex:1; min-width:0; box-sizing:border-box; border:1px solid var(--dfy-p-line);
    background:var(--dfy-p-input); color:var(--dfy-p-text); border-radius:999px;
    padding:7px 13px; font-size:12px; outline:none; font-family:inherit;
    transition:border-color .18s ease;
  }
  #dfy-phrases .dfy-p-search::placeholder{ color:var(--dfy-p-sub); }
  #dfy-phrases .dfy-p-search:focus{ border-color:var(--dfy-p-focus); }
  #dfy-phrases .dfy-p-add{
    appearance:none; flex:none; border:none;
    background:var(--dfy-p-inv-bg); color:var(--dfy-p-inv-text);
    padding:7px 12px; border-radius:999px; font-size:12px; font-weight:600;
    cursor:pointer; font-family:inherit; transition:opacity .18s ease, transform .12s ease;
  }
  #dfy-phrases .dfy-p-add:hover{ opacity:.88; }
  #dfy-phrases .dfy-p-add:active{ transform:scale(.97); }
  #dfy-phrases .dfy-p-close,#dfy-pi .dfy-pi-close{
    appearance:none; flex:none; border:1px solid var(--dfy-p-line);
    background:transparent; color:var(--dfy-p-sub);
    width:28px; height:28px; border-radius:999px; font-size:15px;
    line-height:1; cursor:pointer; font-family:inherit; padding:0;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-phrases .dfy-p-close:hover,#dfy-pi .dfy-pi-close:hover{
    background:var(--dfy-p-item-hover); color:var(--dfy-p-text);
  }
  #dfy-phrases .dfy-p-hint{ padding:0 16px 6px; color:var(--dfy-p-sub); font-size:11px; flex:none; }
  #dfy-phrases .dfy-p-list{ overflow-y:auto; padding:2px 10px 12px; }
  #dfy-phrases .dfy-p-item{
    display:flex; gap:8px; align-items:flex-start; padding:9px 11px; margin:5px 0;
    background:var(--dfy-p-item); border:1px solid var(--dfy-p-line); border-radius:14px;
    cursor:pointer; transition:background .18s ease;
  }
  #dfy-phrases .dfy-p-item:hover{ background:var(--dfy-p-item-hover); }
  #dfy-phrases .dfy-p-main{ flex:1; min-width:0; }
  #dfy-phrases .dfy-p-name{ font-weight:600; font-size:13px; margin-bottom:2px; }
  #dfy-phrases .dfy-p-body{
    color:var(--dfy-p-sub); font-size:12px; line-height:1.45; white-space:pre-wrap;
    display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;
  }
  #dfy-phrases .dfy-p-acts{ display:flex; flex-direction:column; gap:4px; flex:none; }
  #dfy-phrases .dfy-p-acts button{
    appearance:none; border:1px solid var(--dfy-p-line);
    background:transparent; color:var(--dfy-p-sub);
    padding:2px 9px; border-radius:999px; font-size:11px;
    cursor:pointer; font-family:inherit; white-space:nowrap;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-phrases .dfy-p-acts button:hover{ background:var(--dfy-p-item-hover); color:var(--dfy-p-text); }
  #dfy-phrases .dfy-p-acts button.dfy-p-del:hover{ color:#d64545; }
  #dfy-phrases .dfy-p-empty{ padding:18px; text-align:center; color:var(--dfy-p-sub); font-size:12px; }
  #dfy-phrases .dfy-p-form{
    display:none; flex-direction:column; gap:8px; padding:11px 14px 13px; flex:none;
    border-top:1px solid var(--dfy-p-line);
  }
  #dfy-phrases .dfy-p-form.dfy-show{ display:flex; }
  #dfy-phrases .dfy-p-form input,#dfy-phrases .dfy-p-form textarea{
    box-sizing:border-box; width:100%; border:1px solid var(--dfy-p-line);
    background:var(--dfy-p-input); color:var(--dfy-p-text); border-radius:11px;
    padding:8px 11px; font-size:13px; outline:none; font-family:inherit; resize:vertical;
    transition:border-color .18s ease;
  }
  #dfy-phrases .dfy-p-form input:focus,#dfy-phrases .dfy-p-form textarea:focus{
    border-color:var(--dfy-p-focus);
  }
  #dfy-phrases .dfy-p-form-btns{ display:flex; gap:8px; justify-content:flex-end; }
  #dfy-phrases .dfy-p-form-btns button{
    appearance:none; padding:7px 15px; border-radius:999px;
    font-size:12px; font-weight:600; cursor:pointer; font-family:inherit;
    transition:opacity .18s ease, background .18s ease, transform .12s ease;
  }
  #dfy-phrases .dfy-p-form-btns button:active{ transform:scale(.97); }
  #dfy-phrases .dfy-p-save{
    border:none; background:var(--dfy-p-inv-bg); color:var(--dfy-p-inv-text);
  }
  #dfy-phrases .dfy-p-save:hover{ opacity:.88; }
  #dfy-phrases .dfy-p-cancel{
    color:var(--dfy-p-sub); border:1px solid var(--dfy-p-line); background:transparent;
  }
  #dfy-phrases .dfy-p-cancel:hover{ background:var(--dfy-p-item-hover); color:var(--dfy-p-text); }
  #dfy-pi .dfy-pi-head{ display:flex; align-items:center; gap:8px; padding:13px 14px 8px; flex:none; }
  #dfy-pi .dfy-pi-title{ font-weight:600; font-size:14px; flex:1; }
  #dfy-pi .dfy-pi-head button{
    appearance:none; border:1px solid var(--dfy-p-line);
    background:transparent; color:var(--dfy-p-sub);
    padding:6px 11px; border-radius:999px; font-size:12px;
    font-weight:500; cursor:pointer; font-family:inherit;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-pi .dfy-pi-head button:hover{ background:var(--dfy-p-item-hover); color:var(--dfy-p-text); }
  #dfy-pi .dfy-pi-close{ width:28px; height:28px; padding:0 !important; font-size:15px !important; }
  #dfy-pi .dfy-pi-scroll{ overflow-y:auto; padding:2px 14px 13px; }
  #dfy-pi .dfy-pi-sec{
    font-weight:600; font-size:11px; color:var(--dfy-p-sub);
    margin:13px 0 6px; letter-spacing:.08em;
  }
  #dfy-pi .dfy-pi-grid{ display:grid; grid-template-columns:1fr 1fr; gap:7px; }
  #dfy-pi label{ display:flex; flex-direction:column; gap:3px; font-size:11px; color:var(--dfy-p-sub); }
  #dfy-pi label.dfy-pi-wide{ grid-column:1 / -1; }
  #dfy-pi input,#dfy-pi textarea,#dfy-pi select{
    box-sizing:border-box; width:100%; border:1px solid var(--dfy-p-line);
    background:var(--dfy-p-input); color:var(--dfy-p-text); border-radius:10px;
    padding:7px 10px; font-size:12.5px; outline:none; font-family:inherit; resize:vertical;
    transition:border-color .18s ease;
  }
  #dfy-pi input:focus,#dfy-pi textarea:focus,#dfy-pi select:focus{
    border-color:var(--dfy-p-focus);
  }
  #dfy-pi .dfy-pi-item{
    display:grid; grid-template-columns:1.25fr 1.1fr .8fr .55fr .75fr 26px; gap:5px;
    padding:8px; margin:6px 0; background:var(--dfy-p-item);
    border:1px solid var(--dfy-p-line); border-radius:14px;
    align-items:end;
  }
  #dfy-pi .dfy-pi-del{
    appearance:none; border:1px solid var(--dfy-p-line);
    background:transparent; color:var(--dfy-p-sub);
    width:26px; height:30px; border-radius:9px; cursor:pointer;
    font-family:inherit; transition:background .18s ease, color .18s ease;
  }
  #dfy-pi .dfy-pi-del:hover{ background:var(--dfy-p-item-hover); color:#d64545; }
  #dfy-pi .dfy-pi-additem{
    appearance:none; border:1px dashed var(--dfy-p-line);
    background:transparent; color:var(--dfy-p-sub);
    padding:6px 12px; border-radius:999px; font-size:12px; font-weight:500;
    cursor:pointer; font-family:inherit;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-pi .dfy-pi-additem:hover{ background:var(--dfy-p-item-hover); color:var(--dfy-p-text); }
  #dfy-pi .dfy-pi-totals{
    display:flex; gap:14px; flex-wrap:wrap; padding:10px 12px; margin-top:10px;
    background:var(--dfy-p-item);
    border:1px solid var(--dfy-p-line); border-radius:14px;
    font-size:12.5px; color:var(--dfy-p-sub);
  }
  #dfy-pi .dfy-pi-totals b{ color:var(--dfy-p-text); font-variant-numeric:tabular-nums; }
  /* v5.1.0 PI 合同章字段：预览+上传/开关/删除，面板实色可读 */
  #dfy-pi .dfy-pi-stamp{
    display:flex; gap:12px; align-items:center; padding:10px 12px;
    background:var(--dfy-p-item); border:1px solid var(--dfy-p-line); border-radius:14px;
  }
  #dfy-pi .dfy-pi-stamp-preview{
    flex:none; width:76px; height:76px; border-radius:12px; overflow:hidden;
    display:flex; align-items:center; justify-content:center; text-align:center;
    background:#ffffff; border:1px dashed var(--dfy-p-line);
    color:#8a8f98; font-size:11px; line-height:1.5; padding:4px; box-sizing:border-box;
  }
  #dfy-pi .dfy-pi-stamp-preview img{ max-width:100%; max-height:100%; object-fit:contain; display:block; }
  #dfy-pi .dfy-pi-stamp-main{ flex:1; min-width:0; display:flex; flex-direction:column; gap:7px; }
  #dfy-pi .dfy-pi-stamp-row{ display:flex; gap:7px; align-items:center; flex-wrap:wrap; }
  #dfy-pi .dfy-pi-stamp-row button{
    appearance:none; border:1px solid var(--dfy-p-line); background:transparent;
    color:var(--dfy-p-text); padding:5px 12px; border-radius:999px;
    font-size:12px; font-weight:600; cursor:pointer; font-family:inherit;
    transition:background .18s ease, opacity .18s ease;
  }
  #dfy-pi .dfy-pi-stamp-row button:hover{ background:var(--dfy-p-item-hover); }
  #dfy-pi .dfy-pi-stamp-row button:disabled{ opacity:.4; cursor:default; }
  #dfy-pi .dfy-pi-stamp-toggle{
    display:inline-flex !important; flex-direction:row !important; align-items:center; gap:6px;
    font-size:12px !important; font-weight:600; color:var(--dfy-p-text) !important; cursor:pointer;
  }
  #dfy-pi .dfy-pi-stamp-toggle input{ width:auto !important; accent-color:#c5a253; cursor:pointer; }
  #dfy-pi .dfy-pi-stamp-hint{ font-size:11px; color:var(--dfy-p-sub); line-height:1.55; }
  #dfy-pi .dfy-pi-sig-preview{ width:118px; }
  /* v5.1.0 手写签名板：全屏遮罩+白纸画布，鼠标/触摸/触控笔都能写 */
  .dfy-sig-pad-mask{
    position:fixed; inset:0; z-index:100001; display:flex; align-items:center; justify-content:center;
    background:rgba(0,0,0,.55); padding:18px; box-sizing:border-box;
    font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;
  }
  .dfy-sig-pad{
    width:min(640px,100%); background:#1c1c1f; color:#fff; border-radius:20px; padding:16px;
    border:1px solid rgba(255,255,255,.24); box-shadow:0 24px 70px rgba(0,0,0,.6); box-sizing:border-box;
  }
  .dfy-sig-pad[data-dfy-theme="light"]{ background:#fff; color:#111113; border-color:rgba(0,0,0,.16); }
  .dfy-sig-pad-title{ font-weight:600; font-size:14px; margin-bottom:10px; }
  .dfy-sig-pad canvas{
    display:block; width:100%; height:240px; background:#fff; border-radius:14px;
    border:1px dashed #c9ccd2; touch-action:none; cursor:crosshair; box-sizing:border-box;
  }
  .dfy-sig-pad-row{ display:flex; gap:8px; justify-content:flex-end; margin-top:12px; flex-wrap:wrap; }
  .dfy-sig-pad-row button{
    appearance:none; border:1px solid rgba(127,127,127,.45); background:transparent; color:inherit;
    padding:7px 16px; border-radius:999px; font-size:12.5px; font-weight:600; cursor:pointer; font-family:inherit;
  }
  .dfy-sig-pad-row button.dfy-sig-use{ background:#f5f5f7; color:#141416; border-color:transparent; }
  .dfy-sig-pad[data-dfy-theme="light"] .dfy-sig-pad-row button.dfy-sig-use{ background:#1c1c1f; color:#fff; }
  /* v5.1.1 底部精简两行：生成+生成语言 / 打印+摘要+摘要语言+保存 */
  #dfy-pi .dfy-pi-actions{
    display:grid; gap:6px; padding:9px 12px 11px; flex:none;
    grid-template-columns:minmax(0,.8fr) minmax(0,1.05fr) minmax(0,1.35fr) minmax(0,.85fr);
    grid-template-areas:"primary primary lang lang" "print summary summaryLang save";
    border-top:1px solid var(--dfy-p-line);
  }
  #dfy-pi .dfy-pi-primary{ grid-area:primary; }
  #dfy-pi .dfy-pi-lang-quick{ grid-area:lang; }
  #dfy-pi .dfy-pi-print{ grid-area:print; }
  #dfy-pi .dfy-pi-summary-btn{ grid-area:summary; }
  #dfy-pi .dfy-pi-summary-lang{ grid-area:summaryLang; }
  #dfy-pi .dfy-pi-save-draft{ grid-area:save; }
  #dfy-pi .dfy-pi-actions button{
    appearance:none; padding:6px 8px; border-radius:999px; min-width:0;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
    font-size:11.5px; font-weight:600; cursor:pointer; font-family:inherit;
    transition:opacity .18s ease, background .18s ease, transform .12s ease;
  }
  #dfy-pi .dfy-pi-actions button:active{ transform:scale(.97); }
  #dfy-pi .dfy-pi-primary{
    border:none; background:var(--dfy-p-inv-bg); color:var(--dfy-p-inv-text);
  }
  #dfy-pi .dfy-pi-primary:hover{ opacity:.88; }
  #dfy-pi .dfy-pi-ghost{
    color:var(--dfy-p-text); border:1px solid var(--dfy-p-line); background:transparent;
  }
  #dfy-pi .dfy-pi-ghost:hover{ background:var(--dfy-p-item-hover); }
  #dfy-pi .dfy-pi-lang-quick,#dfy-pi .dfy-pi-summary-lang{
    display:flex; flex-direction:row; align-items:center; gap:4px; min-width:0;
    padding:2px 3px 2px 9px; border:1px solid var(--dfy-p-line); border-radius:999px;
    background:var(--dfy-p-input);
    font-size:11.5px; font-weight:600; color:var(--dfy-p-text); white-space:nowrap;
  }
  #dfy-pi .dfy-pi-lang-quick select,#dfy-pi .dfy-pi-summary-lang select{
    flex:1; width:auto; min-width:0; padding:5px 24px 5px 10px; border-radius:999px;
    border:none; background:transparent;
    font-size:12px; font-weight:600; cursor:pointer;
  }
  /* v5.0.4 PI 生成语言自定义下拉：原生 select 选项在深色下白底白字看不见，改深色菜单 */
  #dfy-pi .dfy-pi-lang-dd{ position:relative; flex:1; min-width:0; width:100%; pointer-events:auto; }
  #dfy-pi .dfy-pi-lang-quick .dfy-pi-lang-dd,#dfy-pi .dfy-pi-summary-lang .dfy-pi-lang-dd{ width:auto; }
  #dfy-pi .dfy-pi-lang-trigger{
    appearance:none; box-sizing:border-box; width:100%; display:flex; align-items:center; gap:6px;
    border:1px solid var(--dfy-p-line); background:var(--dfy-p-input); color:var(--dfy-p-text);
    border-radius:10px; padding:7px 10px; font-size:12.5px; font-family:inherit; cursor:pointer;
    text-align:left; outline:none; pointer-events:auto; transition:border-color .18s ease, background .18s ease;
  }
  #dfy-pi .dfy-pi-lang-trigger:hover{ background:var(--dfy-p-item-hover); }
  #dfy-pi .dfy-pi-lang-trigger:focus-visible{ border-color:var(--dfy-p-focus); }
  #dfy-pi .dfy-pi-lang-trigger .dfy-pi-lang-cur{ flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  #dfy-pi .dfy-pi-lang-trigger .dfy-pi-lang-caret{ flex:none; font-size:9px; opacity:.65; transition:transform .2s ease; }
  #dfy-pi .dfy-pi-lang-dd.dfy-open .dfy-pi-lang-caret{ transform:rotate(180deg); }
  #dfy-pi .dfy-pi-lang-quick .dfy-pi-lang-trigger,#dfy-pi .dfy-pi-summary-lang .dfy-pi-lang-trigger{
    padding:4px 7px; border:none; border-radius:999px; background:transparent;
    font-size:11.5px; font-weight:600;
  }
  /* v5.0.6 菜单挂 body 顶层：面板 overflow:hidden+backdrop-filter 会裁掉面板内的 fixed 菜单 */
  .dfy-pi-lang-menu{
    position:fixed; z-index:100000; display:none; box-sizing:border-box; padding:6px;
    pointer-events:auto; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;
    border-radius:14px; background:#1c1c1f; color:#ffffff;
    border:1px solid rgba(255,255,255,.24);
    box-shadow:0 18px 50px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.22);
    animation:dfyGlassIn .16s ease; max-height:min(62vh,440px); overflow-y:auto;
  }
  .dfy-pi-lang-menu[data-dfy-theme="light"]{
    background:#ffffff; color:#111113; border-color:rgba(0,0,0,.16);
    box-shadow:0 18px 50px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.95);
  }
  .dfy-pi-lang-menu.dfy-open{ display:block; }
  .dfy-pi-lang-menu .dfy-pi-lang-opt{
    appearance:none; display:flex; align-items:center; gap:8px; width:100%; box-sizing:border-box;
    border:none; background:transparent; color:inherit; cursor:pointer; text-align:left;
    padding:9px 10px; border-radius:10px; font-size:12.5px; font-family:inherit; white-space:nowrap;
    transition:background .15s ease;
  }
  .dfy-pi-lang-menu .dfy-pi-lang-opt:hover{ background:rgba(127,127,127,.28); }
  .dfy-pi-lang-menu .dfy-pi-lang-opt.dfy-active{ background:#f5f5f7; color:#141416; font-weight:600; }
  .dfy-pi-lang-menu[data-dfy-theme="light"] .dfy-pi-lang-opt.dfy-active{ background:#1c1c1f; color:#ffffff; }
  .dfy-pi-lang-menu .dfy-pi-lang-opt .dfy-pi-lang-check{ flex:none; width:14px; text-align:center; font-size:11px; }
  .dfy-pi-lang-menu .dfy-pi-lang-opt{ font-weight:400; }
  #dfy-pi .dfy-pi-actions .dfy-pi-lang-trigger{ padding:4px 7px; }
  #dfy-pi .dfy-pi-history{ display:none; overflow-y:auto; padding:2px 14px 13px; }
  #dfy-pi.dfy-pi-hist .dfy-pi-scroll,#dfy-pi.dfy-pi-hist .dfy-pi-actions{ display:none; }
  #dfy-pi.dfy-pi-hist .dfy-pi-history{ display:block; }
  #dfy-pi .dfy-pi-hitem{
    display:flex; gap:8px; align-items:center; padding:9px 11px; margin:6px 0;
    background:var(--dfy-p-item); border:1px solid var(--dfy-p-line); border-radius:14px;
    transition:background .18s ease;
  }
  #dfy-pi .dfy-pi-hitem:hover{ background:var(--dfy-p-item-hover); }
  #dfy-pi .dfy-pi-hmain{ flex:1; min-width:0; }
  #dfy-pi .dfy-pi-hname{ font-weight:600; font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  #dfy-pi .dfy-pi-hsub{ color:var(--dfy-p-sub); font-size:11.5px; }
  #dfy-pi .dfy-pi-hitem button{
    appearance:none; border:1px solid var(--dfy-p-line);
    background:transparent; color:var(--dfy-p-sub);
    padding:3px 10px; border-radius:999px; font-size:11px;
    cursor:pointer; font-family:inherit;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-pi .dfy-pi-hitem button:hover{ background:var(--dfy-p-item-hover); color:var(--dfy-p-text); }
  @media (max-width:560px){ #dfy-pi .dfy-pi-actions{ gap:5px; padding:8px 10px 10px; grid-template-columns:minmax(0,.75fr) minmax(0,1fr) minmax(0,1.4fr) minmax(0,.85fr); grid-template-areas:"primary primary lang lang" "print summary summaryLang save"; }
    #dfy-pi .dfy-pi-actions button,#dfy-pi .dfy-pi-lang-quick,#dfy-pi .dfy-pi-summary-lang{ font-size:11px; }
    #dfy-pi .dfy-pi-grid{ grid-template-columns:1fr; }
    #dfy-pi .dfy-pi-item{ grid-template-columns:1fr 1fr 26px; } }
  @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    #dfy-toolbar{ background:rgba(28,28,30,.94); }
    #dfy-toolbar[data-dfy-theme="light"]{ background:rgba(250,250,252,.96); }
    #dfy-phrases,#dfy-pi{ background:rgba(28,28,30,.97); }
    #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"]{ background:rgba(250,250,252,.98); }
    #dfy-toast{ background:rgba(28,28,30,.95); }
  }
  @media (prefers-reduced-motion: reduce) {
    #dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-toast,.dfy-translation,.dfy-voice-out{ animation:none; }
    #dfy-toolbar button,#dfy-phrases button,#dfy-pi button{ transition:none; }
    #dfy-toolbar::before{ animation:none; }
  }

  /* 玻璃材质层（v4.8 最终覆盖见 DFY_CSS 末尾） */
  #dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-toast,#dfy-toolbar .dfy-settings-pop{
    -webkit-backdrop-filter:blur(var(--dfy-blur,20px)) saturate(var(--dfy-sat,115%)) brightness(var(--dfy-bright,1.03));
    backdrop-filter:blur(var(--dfy-blur,20px)) saturate(var(--dfy-sat,115%)) brightness(var(--dfy-bright,1.03));
  }
  /* 工具栏本体：中性微 tint + 指针镜面光（--dfy-lx/--dfy-ly 由 JS 跟随指针），无噪点无彩色渐变 */
  #dfy-toolbar{
    --dfy-inv-bg:linear-gradient(180deg, rgba(255,255,255,.30), rgba(255,255,255,.16) 48%, rgba(255,255,255,.08));
    --dfy-inv-text:#ffffff;
    background:
      radial-gradient(230px 100px at var(--dfy-lx,18%) var(--dfy-ly,-40%),
        rgba(255,255,255,calc(.10 + var(--dfy-glass-t,.55)*.16)), rgba(255,255,255,0) 62%),
      linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,0) 46%, rgba(0,0,0,.09)),
      rgba(26,26,30,var(--dfy-alpha,.42));
    border:1px solid rgba(255,255,255,calc(.20 + var(--dfy-glass-t,.55)*.22));
    text-shadow:0 1px 10px rgba(0,0,0,.62), 0 0 3px rgba(0,0,0,.45);
    box-shadow:
      inset 0 1.5px 0 rgba(255,255,255,calc(.42 + var(--dfy-glass-t,.55)*.40)),
      inset 0 -1.5px 0 rgba(0,0,0,.30),
      inset 1.5px 0 0 rgba(255,255,255,.15),
      inset -1.5px 0 0 rgba(255,255,255,.19),
      inset 0 -12px 20px rgba(0,0,0,.16),
      inset 0 10px 18px rgba(255,255,255,.05),
      0 12px 36px rgba(0,0,0,.34), 0 2px 8px rgba(0,0,0,.22);
  }
  #dfy-toolbar::before{ opacity:.16; filter:blur(26px); }
  #dfy-toolbar::after{
    content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none;
    background:linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,0) 38%);
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    --dfy-inv-bg:linear-gradient(180deg, rgba(24,24,28,.44), rgba(24,24,28,.32) 48%, rgba(24,24,28,.26));
    --dfy-inv-text:#ffffff;
    background:
      radial-gradient(230px 100px at var(--dfy-lx,18%) var(--dfy-ly,-40%),
        rgba(255,255,255,calc(.30 + var(--dfy-glass-t,.55)*.40)), rgba(255,255,255,0) 62%),
      linear-gradient(180deg, rgba(255,255,255,.20), rgba(255,255,255,0) 46%, rgba(0,0,0,.07)),
      rgba(246,246,249,var(--dfy-alpha-l,.45));
    border-color:rgba(255,255,255,calc(.45 + var(--dfy-glass-t,.55)*.40));
    text-shadow:0 1px 8px rgba(255,255,255,.65), 0 0 3px rgba(255,255,255,.5);
    box-shadow:
      inset 0 1.5px 0 rgba(255,255,255,.95),
      inset 0 -1.5px 0 rgba(0,0,0,.20),
      inset 1.5px 0 0 rgba(255,255,255,.13),
      inset -1.5px 0 0 rgba(255,255,255,.17),
      inset 0 -12px 20px rgba(0,0,0,.10),
      0 12px 36px rgba(30,40,70,.16), 0 2px 8px rgba(30,40,70,.10);
  }
  #dfy-toolbar .dfy-seg{
    background:linear-gradient(180deg, rgba(0,0,0,.20), rgba(255,255,255,.05));
    box-shadow:inset 0 1px 5px rgba(0,0,0,.30), inset 0 -1px 0 rgba(255,255,255,.16);
  }
  #dfy-toolbar .dfy-seg button.dfy-active,#dfy-toolbar .dfy-go,
  #dfy-toolbar .dfy-phrase-btn.dfy-open,#dfy-toolbar .dfy-pi-btn.dfy-open,
  #dfy-toolbar .dfy-update-btn{
    box-shadow:inset 0 1.5px 0 rgba(255,255,255,.75), inset 0 -8px 14px rgba(0,0,0,.14),
      inset 1px 0 0 rgba(255,255,255,.14), inset -1px 0 0 rgba(255,255,255,.18),
      0 4px 16px rgba(0,0,0,.22);
    text-shadow:0 1px 8px rgba(0,0,0,.40);
  }
  #dfy-toolbar .dfy-phrase-btn,#dfy-toolbar .dfy-pi-btn{
    background:rgba(255,255,255,.06);
    border-color:rgba(255,255,255,.22);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28), inset 0 -6px 10px rgba(0,0,0,.10);
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-phrase-btn,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-pi-btn{
    background:rgba(255,255,255,.28); border-color:rgba(0,0,0,.10);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.85), inset 0 -6px 10px rgba(0,0,0,.10);
  }
  /* 面板：同材质，tint 略实保证表单可读；镜面光跟随指针 */
  #dfy-phrases,#dfy-pi{
    --dfy-p-inv-bg:linear-gradient(180deg, rgba(255,255,255,.30), rgba(255,255,255,.16) 48%, rgba(255,255,255,.08));
    --dfy-p-inv-text:#ffffff;
    background:
      radial-gradient(420px 240px at var(--dfy-lx,20%) var(--dfy-ly,-10%),
        rgba(255,255,255,calc(.07 + var(--dfy-glass-t,.55)*.12)), rgba(255,255,255,0) 62%),
      linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,0) 30%),
      rgba(26,26,30,calc(var(--dfy-alpha,.42)*.82 + .12));
    border:1px solid rgba(255,255,255,calc(.18 + var(--dfy-glass-t,.55)*.20));
    box-shadow:
      inset 0 1.5px 0 rgba(255,255,255,calc(.38 + var(--dfy-glass-t,.55)*.38)),
      inset 0 -1.5px 0 rgba(0,0,0,.30),
      inset 1.5px 0 0 rgba(255,255,255,.13),
      inset -1.5px 0 0 rgba(255,255,255,.17),
      inset 0 -20px 36px rgba(0,0,0,.16),
      0 20px 54px rgba(0,0,0,.38);
  }
  #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"]{
    --dfy-p-inv-bg:linear-gradient(180deg, rgba(24,24,28,.44), rgba(24,24,28,.32) 48%, rgba(24,24,28,.26));
    --dfy-p-inv-text:#ffffff;
    background:
      radial-gradient(420px 240px at var(--dfy-lx,20%) var(--dfy-ly,-10%),
        rgba(255,255,255,calc(.26 + var(--dfy-glass-t,.55)*.36)), rgba(255,255,255,0) 62%),
      linear-gradient(180deg, rgba(255,255,255,.22), rgba(255,255,255,0) 30%),
      rgba(246,246,249,calc(var(--dfy-alpha-l,.45)*.82 + .12));
    border-color:rgba(255,255,255,calc(.45 + var(--dfy-glass-t,.55)*.40));
    box-shadow:
      inset 0 1.5px 0 rgba(255,255,255,.95),
      inset 1.5px 0 0 rgba(255,255,255,.11),
      inset -1.5px 0 0 rgba(255,255,255,.15),
      0 20px 54px rgba(30,40,70,.18);
  }
  /* toast / 译文块：去噪点，轻 tint */
  #dfy-toast{
    background:
      linear-gradient(180deg, rgba(255,255,255,.09), rgba(255,255,255,0) 55%),
      rgba(26,26,30,calc(var(--dfy-alpha,.42)*.85 + .14));
    border-color:rgba(255,255,255,.24);
    box-shadow:inset 0 1.5px 0 rgba(255,255,255,.45), inset 1px 0 0 rgba(255,255,255,.12),
      inset -1px 0 0 rgba(255,255,255,.16), 0 10px 30px rgba(0,0,0,.30);
  }
  .dfy-translation{
    background:
      radial-gradient(110% 160% at 8% -30%, rgba(255,255,255,.13), rgba(255,255,255,0) 55%),
      linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,0) 45%, rgba(0,0,0,.06)),
      rgba(127,127,127,.10);
    border-color:rgba(255,255,255,.18);
    box-shadow:inset 0 1.5px 0 rgba(255,255,255,.34), inset 1px 0 0 rgba(255,255,255,.10),
      inset -1px 0 0 rgba(255,255,255,.14), inset 0 -8px 14px rgba(0,0,0,.10),
      0 4px 16px rgba(0,0,0,.10);
  }

  /* ===== v4.6.1 面板可读性：实色玻璃、无折射、无彩边（通透滑杆只影响工具栏） ===== */
  #dfy-phrases,#dfy-pi,#dfy-toolbar .dfy-settings-pop,#dfy-toolbar .dfy-lang-menu,#dfy-toast{
    -webkit-backdrop-filter:blur(18px) saturate(100%) !important;
    backdrop-filter:blur(18px) saturate(100%) !important;
  }
  #dfy-phrases,#dfy-pi{
    --dfy-p-text:#ffffff; --dfy-p-sub:#c9c9ce;
    --dfy-p-item:rgba(255,255,255,.08); --dfy-p-item-hover:rgba(255,255,255,.14);
    --dfy-p-input:rgba(255,255,255,.10); --dfy-p-line:rgba(255,255,255,.22);
    --dfy-p-focus:rgba(255,255,255,.65);
    --dfy-p-inv-bg:#f5f5f7; --dfy-p-inv-text:#141416;
    background:linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,0) 26%), rgba(28,28,31,.97) !important;
    border:1px solid rgba(255,255,255,.24) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28), 0 22px 56px rgba(0,0,0,.55) !important;
    color:#ffffff !important; text-shadow:none !important;
  }
  #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"]{
    --dfy-p-text:#111113; --dfy-p-sub:#45454a;
    --dfy-p-item:rgba(0,0,0,.05); --dfy-p-item-hover:rgba(0,0,0,.09);
    --dfy-p-input:rgba(0,0,0,.06); --dfy-p-line:rgba(0,0,0,.18);
    --dfy-p-focus:rgba(0,0,0,.55);
    --dfy-p-inv-bg:#1c1c1f; --dfy-p-inv-text:#ffffff;
    background:linear-gradient(180deg, rgba(255,255,255,.65), rgba(255,255,255,0) 26%), rgba(250,250,252,.98) !important;
    border:1px solid rgba(0,0,0,.16) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.95), 0 22px 56px rgba(0,0,0,.28) !important;
    color:#111113 !important;
  }
  #dfy-phrases input,#dfy-phrases textarea,#dfy-pi input,#dfy-pi textarea,#dfy-pi select{
    color:var(--dfy-p-text) !important; background:var(--dfy-p-input) !important;
    border-color:var(--dfy-p-line) !important;
  }
  #dfy-phrases input::placeholder,#dfy-phrases textarea::placeholder,
  #dfy-pi input::placeholder,#dfy-pi textarea::placeholder{ color:var(--dfy-p-sub) !important; opacity:1; }
  #dfy-toolbar .dfy-settings-pop,#dfy-toolbar .dfy-lang-menu{
    background:rgba(28,28,31,.97) !important; color:#ffffff !important;
    border:1px solid rgba(255,255,255,.24) !important; text-shadow:none !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-settings-pop,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-menu{
    background:rgba(250,250,252,.98) !important; color:#111113 !important;
    border:1px solid rgba(0,0,0,.16) !important;
  }
  #dfy-toast{ background:rgba(28,28,31,.96) !important; color:#ffffff !important; }
  /* 工具栏只留 subtle 折射：饱和封顶、无彩色边光 */

  /* ===== v4.6.4 玻璃精修：Apple specular edge + adaptive tint + layered shadow；
         Huawei immersive light：环境光晕从内容溢出、柔光跟随指针。面板实色不变。 ===== */
  #dfy-toolbar{
    background:
      radial-gradient(240px 110px at var(--dfy-lx,18%) var(--dfy-ly,-30%),
        rgba(255,255,255,calc(.10 + var(--dfy-glass-t,.55)*.10)), rgba(255,255,255,0) 60%),
      linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,.02) 42%, rgba(0,0,0,.10)),
      rgba(29,29,33,var(--dfy-alpha,.55)) !important;
    border:1px solid rgba(255,255,255,.28) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.55),
      inset 0 -1px 0 rgba(255,255,255,.16),
      inset 1px 0 0 rgba(255,255,255,.14),
      inset -1px 0 0 rgba(255,255,255,.14),
      inset 0 -14px 22px rgba(0,0,0,.18),
      inset 0 12px 20px rgba(255,255,255,.05),
      0 18px 42px rgba(0,0,0,.30),
      0 4px 14px rgba(0,0,0,.20),
      0 1px 3px rgba(0,0,0,.24) !important;
  }
  #dfy-toolbar::before{
    inset:-22px -14px !important; filter:blur(30px) !important; opacity:.55 !important;
    background:
      radial-gradient(46% 130% at var(--dfy-lx,22%) 50%, rgba(255,244,224,.34), rgba(255,244,224,0) 72%),
      radial-gradient(52% 130% at calc(100% - var(--dfy-lx,22%)) 50%, rgba(224,236,255,.26), rgba(224,236,255,0) 72%) !important;
  }
  #dfy-toolbar::after{
    background:
      linear-gradient(180deg, rgba(255,255,255,.16), rgba(255,255,255,0) 34%),
      radial-gradient(180px 60px at var(--dfy-lx,18%) 0%, rgba(255,255,255,.22), rgba(255,255,255,0) 70%) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      radial-gradient(240px 110px at var(--dfy-lx,18%) var(--dfy-ly,-30%),
        rgba(255,255,255,calc(.34 + var(--dfy-glass-t,.55)*.26)), rgba(255,255,255,0) 60%),
      linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,.08) 42%, rgba(0,0,0,.05)),
      rgba(249,249,251,var(--dfy-alpha-l,.58)) !important;
    border:1px solid rgba(255,255,255,.72) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.98),
      inset 0 -1px 0 rgba(0,0,0,.10),
      inset 1px 0 0 rgba(255,255,255,.55),
      inset -1px 0 0 rgba(255,255,255,.55),
      inset 0 -14px 22px rgba(0,0,0,.07),
      0 18px 42px rgba(31,38,52,.18),
      0 4px 14px rgba(31,38,52,.12),
      0 1px 3px rgba(31,38,52,.14) !important;
  }
  #dfy-phrases,#dfy-pi{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.30),
      inset 0 -1px 0 rgba(255,255,255,.08),
      0 24px 60px rgba(0,0,0,.52),
      0 6px 20px rgba(0,0,0,.34) !important;
  }
  #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"]{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.98),
      inset 0 -1px 0 rgba(0,0,0,.06),
      0 24px 60px rgba(31,38,52,.24),
      0 6px 20px rgba(31,38,52,.14) !important;
  }

  /* ===== v4.6.4 沉浸光去热点：环境光改居中宽幅均匀低亮，不跟随指针 =====
     旧版双径向光晕+指针镜面光叠加，指针停右侧时在检查更新/设置上形成亮斑。
     新版：单层居中椭圆光晕、alpha 大幅降低、无呼吸动画；工具栏本体只留
     均匀上下渐变，::after 只留均匀顶部 sheen。按钮自身 hover 高光保留。 */
  #dfy-toolbar{
    background:
      linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.02) 42%, rgba(0,0,0,.08)),
      rgba(29,29,33,var(--dfy-alpha,.55)) !important;
  }
  #dfy-toolbar::before{
    inset:-18px -10px !important; filter:blur(34px) !important; opacity:1 !important;
    animation:none !important;
    background:radial-gradient(72% 150% at 50% 50%, rgba(235,240,248,.10), rgba(235,240,248,0) 72%) !important;
  }
  #dfy-toolbar::after{
    background:linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,0) 34%) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      linear-gradient(180deg, rgba(255,255,255,.30), rgba(255,255,255,.08) 42%, rgba(0,0,0,.04)),
      rgba(249,249,251,var(--dfy-alpha-l,.58)) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]::before{
    background:radial-gradient(72% 150% at 50% 50%, rgba(255,255,255,.16), rgba(255,255,255,0) 72%) !important;
  }

  /* ===== v4.7.0 高级感精修：克制、秩序、细腻 =====
     原则：高级感来自对齐与留白，不是堆高光。统一 30px 控件高与字阶，
     分组发丝线，按钮三级层级，边框/阴影收细，动效收敛。无彩虹、无热点。 */
  #dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-toast{
    font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
    -webkit-font-smoothing:antialiased; text-rendering:optimizeLegibility;
    letter-spacing:.01em;
  }
  #dfy-toolbar{
    height:44px; max-height:44px; gap:2px; padding:6px 7px;
    font-size:12.5px; text-shadow:none !important;
    background:
      linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.018) 44%, rgba(0,0,0,.055)),
      rgba(27,27,31,var(--dfy-alpha,.55)) !important;
    border:1px solid rgba(255,255,255,.16) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.34),
      inset 0 -1px 0 rgba(0,0,0,.22),
      inset 1px 0 0 rgba(255,255,255,.06),
      inset -1px 0 0 rgba(255,255,255,.06),
      0 16px 40px rgba(0,0,0,.30),
      0 3px 10px rgba(0,0,0,.18),
      0 1px 2px rgba(0,0,0,.20) !important;
  }
  #dfy-toolbar::before{
    inset:-14px -8px !important; filter:blur(28px) !important;
    background:radial-gradient(68% 140% at 50% 50%, rgba(235,240,248,.07), rgba(235,240,248,0) 72%) !important;
  }
  #dfy-toolbar::after{
    background:linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,0) 36%) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      linear-gradient(180deg, rgba(255,255,255,.42), rgba(255,255,255,.14) 44%, rgba(0,0,0,.025)),
      rgba(248,248,250,var(--dfy-alpha-l,.58)) !important;
    border:1px solid rgba(255,255,255,.66) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.92),
      inset 0 -1px 0 rgba(0,0,0,.07),
      0 16px 40px rgba(31,38,52,.16),
      0 3px 10px rgba(31,38,52,.10),
      0 1px 2px rgba(31,38,52,.12) !important;
  }
  /* 分组发丝分隔线：主操作 | 工具 | 开关 | 系统 */
  #dfy-toolbar .dfy-divider{
    flex:none; width:1px; height:18px; margin:0 5px; align-self:center;
    background:linear-gradient(180deg, transparent, rgba(255,255,255,.20) 30%, rgba(255,255,255,.20) 70%, transparent);
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-divider{
    background:linear-gradient(180deg, transparent, rgba(0,0,0,.14) 30%, rgba(0,0,0,.14) 70%, transparent);
  }
  #dfy-toolbar.dfy-collapsed .dfy-divider{ display:none; }
  /* 统一控件高与内边距节奏 */
  #dfy-toolbar .dfy-lang-btn,#dfy-toolbar .dfy-go,
  #dfy-toolbar .dfy-phrase-btn,#dfy-toolbar .dfy-pi-btn,
  #dfy-toolbar .dfy-auto,#dfy-toolbar .dfy-update-btn{
    height:30px; box-sizing:border-box; padding:0 12px;
    display:inline-flex; align-items:center; justify-content:center;
    font-size:12.5px; line-height:1; letter-spacing:.01em;
  }
  /* 一级：中文→译文（唯一主操作，实心玻璃） */
  #dfy-toolbar .dfy-go{
    gap:6px; padding:0 14px; font-weight:600;
    background:linear-gradient(180deg, rgba(255,255,255,.94), rgba(240,242,246,.88)) !important;
    color:#17181c !important; border:1px solid rgba(255,255,255,.55) !important;
    box-shadow:inset 0 1px 0 #fff, inset 0 -1px 0 rgba(0,0,0,.08), 0 2px 8px rgba(0,0,0,.20) !important;
    text-shadow:none !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-go{
    background:linear-gradient(180deg, #2c2c30, #1b1b1f) !important; color:#f5f5f7 !important;
    border-color:rgba(0,0,0,.35) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.22), 0 2px 8px rgba(0,0,0,.18) !important;
  }
  #dfy-toolbar .dfy-go svg{ width:13px; height:13px; opacity:.72; }
  #dfy-toolbar .dfy-go:hover{ opacity:1; filter:brightness(1.03); }
  /* 二级：语种/话术/PI（半透填充，无描边堆叠） */
  #dfy-toolbar .dfy-lang-btn{
    gap:6px; font-weight:550;
    background:rgba(255,255,255,.11) !important; color:var(--dfy-text) !important;
    border:1px solid rgba(255,255,255,.10) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.16) !important; text-shadow:none !important;
  }
  #dfy-toolbar .dfy-lang-btn .dfy-lang-caret{
    font-size:8px; opacity:.55; transform:translateY(.5px);
  }
  #dfy-toolbar .dfy-lang-wrap.dfy-open .dfy-lang-caret{ transform:translateY(.5px) rotate(180deg); }
  #dfy-toolbar .dfy-phrase-btn,#dfy-toolbar .dfy-pi-btn{
    font-weight:500; background:transparent !important;
    border:1px solid transparent !important; box-shadow:none !important;
    color:var(--dfy-text) !important; text-shadow:none !important;
  }
  #dfy-toolbar .dfy-lang-btn:hover,#dfy-toolbar .dfy-phrase-btn:hover,
  #dfy-toolbar .dfy-pi-btn:hover{ background:rgba(255,255,255,.14) !important; opacity:1; }
  #dfy-toolbar .dfy-phrase-btn.dfy-open,#dfy-toolbar .dfy-pi-btn.dfy-open{
    background:rgba(255,255,255,.17) !important; font-weight:600;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.20) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-btn{
    background:rgba(0,0,0,.055) !important; border-color:rgba(0,0,0,.06) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.65) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-btn:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-phrase-btn:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-pi-btn:hover{ background:rgba(0,0,0,.07) !important; }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-phrase-btn.dfy-open,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-pi-btn.dfy-open{ background:rgba(0,0,0,.10) !important; }
  /* 三级：开关/更新（纯文本，弱化） */
  #dfy-toolbar .dfy-auto,#dfy-toolbar .dfy-update-btn{
    padding:0 9px; font-size:12px; font-weight:500; color:var(--dfy-sub);
    background:transparent !important; border:none !important; box-shadow:none !important;
    text-shadow:none !important;
  }
  #dfy-toolbar .dfy-auto:hover,#dfy-toolbar .dfy-update-btn:hover{
    background:rgba(255,255,255,.09) !important; color:var(--dfy-text); opacity:1;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-auto:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-update-btn:hover{ background:rgba(0,0,0,.06) !important; }
  #dfy-toolbar .dfy-auto{ gap:6px; }
  #dfy-toolbar .dfy-auto .dfy-dot,#dfy-toolbar .dfy-update-btn::before{
    width:6px; height:6px;
  }
  #dfy-toolbar .dfy-auto.dfy-on{ color:var(--dfy-text); }
  #dfy-toolbar .dfy-auto.dfy-on .dfy-dot{
    background:var(--dfy-text); box-shadow:0 0 0 3px rgba(255,255,255,.10);
  }
  #dfy-toolbar .dfy-update-btn.dfy-has-new{
    background:rgba(255,255,255,.14) !important; color:var(--dfy-text) !important; font-weight:600;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.18) !important;
  }
  #dfy-toolbar .dfy-update-btn.dfy-has-new::before{ background:#d9a441; }
  #dfy-toolbar .dfy-update-btn .dfy-upd-fillbar{
    background:linear-gradient(90deg, rgba(217,164,65,.38), rgba(217,164,65,.62));
    transition:width .3s cubic-bezier(.2,.8,.2,1);
  }
  /* 图标按钮：设置/收起，SVG 对齐、同尺寸 */
  #dfy-toolbar .dfy-settings-btn,#dfy-toolbar .dfy-min{
    width:30px; height:30px; flex:none; padding:0;
    display:inline-flex; align-items:center; justify-content:center;
    border-radius:999px; border:1px solid transparent !important;
    background:transparent !important; box-shadow:none !important;
    color:var(--dfy-sub);
  }
  #dfy-toolbar .dfy-settings-btn svg{ width:16px; height:16px; display:block; }
  #dfy-toolbar .dfy-settings-btn:hover,#dfy-toolbar .dfy-min:hover{
    background:rgba(255,255,255,.10) !important; color:var(--dfy-text);
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-settings-btn:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-min:hover{ background:rgba(0,0,0,.06) !important; }
  #dfy-toolbar .dfy-settings-wrap.dfy-open .dfy-settings-btn{
    background:rgba(255,255,255,.16) !important; color:var(--dfy-text);
  }
  #dfy-toolbar .dfy-min{ font-size:15px; font-weight:400; margin-left:0; }
  /* 动效收敛：短、顺、无弹跳感过头 */
  #dfy-toolbar > button,#dfy-toolbar .dfy-lang-btn,#dfy-toolbar .dfy-settings-btn{
    transition:transform .22s cubic-bezier(.2,.8,.2,1), background .16s ease,
      color .16s ease, opacity .16s ease, box-shadow .2s ease !important;
  }
  #dfy-toolbar > button::after{ opacity:0 !important; }
  #dfy-toolbar > button:hover::after{ opacity:.35 !important; }
  #dfy-toolbar > button:active,#dfy-toolbar .dfy-lang-btn:active,
  #dfy-toolbar .dfy-settings-btn:active{ transform:scale(.975) !important; }
  #dfy-toolbar button:focus-visible{
    outline:2px solid rgba(255,255,255,.55); outline-offset:1px;
  }
  #dfy-toolbar[data-dfy-theme="light"] button:focus-visible{ outline-color:rgba(0,0,0,.35); }
  /* 面板：圆角/间距/字阶统一，实色可读不变 */
  #dfy-phrases,#dfy-pi{ border-radius:22px !important; }
  #dfy-toolbar .dfy-lang-menu,#dfy-toolbar .dfy-settings-pop{ border-radius:18px !important; }
  #dfy-phrases .dfy-p-head,#dfy-pi .dfy-pi-head{
    padding:15px 16px 11px !important;
  }
  #dfy-toast{
    padding:9px 16px; font-size:12.5px; font-weight:500;
    border-color:rgba(255,255,255,.16) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.22), 0 12px 32px rgba(0,0,0,.32) !important;
  }
  .dfy-translation{
    border-radius:14px; padding:9px 12px 10px; line-height:1.55;
    border-color:rgba(255,255,255,.12);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.20), 0 3px 12px rgba(0,0,0,.08);
  }
  @media (max-width:1180px){
    #dfy-toolbar{ gap:1px; padding:6px 5px; }
    #dfy-toolbar .dfy-divider{ margin:0 3px; }
    #dfy-toolbar .dfy-lang-btn,#dfy-toolbar .dfy-phrase-btn,
    #dfy-toolbar .dfy-pi-btn{ padding:0 9px; }
    #dfy-toolbar .dfy-go{ padding:0 11px; }
    #dfy-toolbar .dfy-auto,#dfy-toolbar .dfy-update-btn{ padding:0 7px; }
  }

  /* ===== v4.8.0 干净高级磨砂玻璃（最终材质，覆盖此前所有玻璃层）=====
     无位移、无扭曲、无色散：只有适度 backdrop blur + 低饱和 + 中性 tint。
     顶部一道镜面边、柔和分层阴影、均匀低亮环境光。面板实色保证可读。 */
  #dfy-toolbar{
    -webkit-backdrop-filter:blur(var(--dfy-blur,20px)) saturate(var(--dfy-sat,115%)) !important;
    backdrop-filter:blur(var(--dfy-blur,20px)) saturate(var(--dfy-sat,115%)) !important;
    background:
      linear-gradient(180deg, rgba(255,255,255,.09), rgba(255,255,255,.025) 45%, rgba(0,0,0,.05)),
      rgba(28,28,32,var(--dfy-alpha,.62)) !important;
    border:1px solid rgba(255,255,255,.18) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.38),
      inset 0 -1px 0 rgba(0,0,0,.20),
      0 14px 36px rgba(0,0,0,.30),
      0 3px 10px rgba(0,0,0,.18) !important;
  }
  /* 单通道低强度折射：同一位移图作用于整幅 backdrop，无 RGB 分离=无色散彩虹 */
  html.dfy-refract #dfy-toolbar{
    -webkit-backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,17px)) saturate(var(--dfy-sat,107%)) !important;
    backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,17px)) saturate(var(--dfy-sat,107%)) !important;
  }
  #dfy-toolbar::before{
    inset:-14px -8px !important; filter:blur(30px) !important; opacity:1 !important;
    animation:none !important;
    background:radial-gradient(68% 140% at 50% 50%, rgba(238,242,248,.08), rgba(238,242,248,0) 72%) !important;
  }
  #dfy-toolbar::after{
    background:linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,0) 36%) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      linear-gradient(180deg, rgba(255,255,255,.46), rgba(255,255,255,.16) 45%, rgba(0,0,0,.02)),
      rgba(248,248,250,var(--dfy-alpha-l,.65)) !important;
    border:1px solid rgba(255,255,255,.70) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.95),
      inset 0 -1px 0 rgba(0,0,0,.06),
      0 14px 36px rgba(31,38,52,.16),
      0 3px 10px rgba(31,38,52,.10) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]::before{
    background:radial-gradient(68% 140% at 50% 50%, rgba(255,255,255,.20), rgba(255,255,255,0) 72%) !important;
  }
  /* 面板可读性保证：实色、高对比、零折射（折射只作用于工具栏） */
  #dfy-phrases,#dfy-pi,#dfy-toolbar .dfy-settings-pop,#dfy-toolbar .dfy-lang-menu,#dfy-toast{
    -webkit-backdrop-filter:blur(20px) saturate(100%) !important;
    backdrop-filter:blur(20px) saturate(100%) !important;
  }
  #dfy-phrases,#dfy-pi{
    --dfy-p-text:#ffffff; --dfy-p-sub:#d2d2d8;
    --dfy-p-item:rgba(255,255,255,.09); --dfy-p-item-hover:rgba(255,255,255,.15);
    --dfy-p-input:rgba(255,255,255,.11); --dfy-p-line:rgba(255,255,255,.26);
    --dfy-p-focus:rgba(255,255,255,.75);
    --dfy-p-inv-bg:#f5f5f7; --dfy-p-inv-text:#141416;
    background:linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,0) 24%), rgba(26,26,30,.98) !important;
    border:1px solid rgba(255,255,255,.20) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28), 0 22px 56px rgba(0,0,0,.52), 0 4px 16px rgba(0,0,0,.32) !important;
    color:#ffffff !important; text-shadow:none !important;
  }
  #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"]{
    --dfy-p-text:#0d0d0f; --dfy-p-sub:#3c3c42;
    --dfy-p-item:rgba(0,0,0,.055); --dfy-p-item-hover:rgba(0,0,0,.10);
    --dfy-p-input:rgba(0,0,0,.065); --dfy-p-line:rgba(0,0,0,.22);
    --dfy-p-focus:rgba(0,0,0,.65);
    --dfy-p-inv-bg:#1c1c1f; --dfy-p-inv-text:#ffffff;
    background:linear-gradient(180deg, rgba(255,255,255,.60), rgba(255,255,255,0) 24%), rgba(250,250,252,.99) !important;
    border:1px solid rgba(0,0,0,.14) !important;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.98), 0 22px 56px rgba(31,38,52,.24), 0 4px 16px rgba(31,38,52,.14) !important;
    color:#0d0d0f !important; text-shadow:none !important;
  }
  #dfy-phrases input,#dfy-phrases textarea,#dfy-pi input,#dfy-pi textarea,#dfy-pi select{
    color:var(--dfy-p-text) !important; background:var(--dfy-p-input) !important;
    border-color:var(--dfy-p-line) !important;
  }
  #dfy-phrases input::placeholder,#dfy-phrases textarea::placeholder,
  #dfy-pi input::placeholder,#dfy-pi textarea::placeholder{ color:var(--dfy-p-sub) !important; opacity:1; }
  #dfy-toolbar .dfy-settings-pop,#dfy-toolbar .dfy-lang-menu{
    background:rgba(26,26,30,.98) !important; color:#ffffff !important;
    border:1px solid rgba(255,255,255,.20) !important; text-shadow:none !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-settings-pop,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-menu{
    background:rgba(250,250,252,.99) !important; color:#0d0d0f !important;
    border:1px solid rgba(0,0,0,.14) !important;
  }
  #dfy-toast{ background:rgba(26,26,30,.97) !important; color:#ffffff !important; }

  /* ===== v4.9.0 华为沉浸光感加回：均匀宽幅环境光晕 =====
     光从工具栏向外溢出：左右对称双光源（冷蓝灰/暖白，极低饱和）+ 中央柔光，
     大范围 blur 抹平，无单点热点、不跟随指针、无彩虹；缓慢呼吸。
     面板保持实色（上方规则不变），折射仍只作用于工具栏。 */
  #dfy-toolbar{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.42),
      inset 0 -1px 0 rgba(0,0,0,.20),
      0 14px 36px rgba(0,0,0,.30),
      0 3px 10px rgba(0,0,0,.18),
      0 0 34px rgba(186,208,242,.26),
      0 0 78px rgba(255,232,202,.13) !important;
  }
  #dfy-toolbar::before{
    content:"" !important; position:absolute !important; z-index:-1 !important;
    inset:-36px -30px !important; border-radius:999px !important;
    filter:blur(26px) !important; pointer-events:none !important;
    opacity:.92 !important;
    background:
      radial-gradient(58% 165% at 26% 50%, rgba(196,218,252,.34), rgba(196,218,252,0) 72%),
      radial-gradient(58% 165% at 74% 50%, rgba(255,234,208,.30), rgba(255,234,208,0) 72%),
      radial-gradient(72% 150% at 50% 50%, rgba(238,243,250,.22), rgba(238,243,250,0) 76%) !important;
    animation:dfyHalo 7s ease-in-out infinite alternate !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.95),
      inset 0 -1px 0 rgba(0,0,0,.06),
      0 14px 36px rgba(31,38,52,.16),
      0 3px 10px rgba(31,38,52,.10),
      0 0 34px rgba(170,198,242,.38),
      0 0 78px rgba(255,226,188,.22) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]::before{
    background:
      radial-gradient(58% 165% at 26% 50%, rgba(186,212,252,.46), rgba(186,212,252,0) 72%),
      radial-gradient(58% 165% at 74% 50%, rgba(255,228,196,.42), rgba(255,228,196,0) 72%),
      radial-gradient(72% 150% at 50% 50%, rgba(255,255,255,.34), rgba(255,255,255,0) 76%) !important;
  }
  @media (prefers-reduced-motion: reduce){
    #dfy-toolbar::before{ animation:none !important; }
  }

  /* ===== v4.9.0 华为沉浸光感（按 HarmonyOS 原理重做）=====
     不是大白光晕：①环境色提取——JS 采样工具栏周围内容色（气泡/背景），
     光晕颜色随内容变、向外漫溢；②边缘流光——光沿玻璃 rim 流动勾勒层次；
     ③光随指动——指针处柔光牵引；④材质分级——工具栏 THIN 通透，
     PI/话术 ULTRA_THICK 实色可读（上方规则不变）。零彩虹、无热点白斑。 */
  @property --dfy-ang { syntax:"<angle>"; initial-value:0deg; inherits:false; }
  #dfy-toolbar{
    --dfy-amb-l:rgba(64,196,140,.42); --dfy-amb-r:rgba(96,150,235,.36);
    --dfy-amb-c:rgba(210,226,245,.20);
    background:
      radial-gradient(340px 120px at var(--dfy-lx,50%) var(--dfy-ly,-60%), rgba(255,255,255,.13), rgba(255,255,255,0) 70%),
      linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.02) 45%, rgba(0,0,0,.06)),
      rgba(24,26,30,var(--dfy-alpha,.58)) !important;
    border:1px solid rgba(255,255,255,.16) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.40),
      inset 0 -1px 0 rgba(0,0,0,.22),
      0 16px 40px rgba(0,0,0,.34), 0 3px 10px rgba(0,0,0,.20),
      0 6px 42px -6px var(--dfy-amb-l), 0 6px 42px -6px var(--dfy-amb-r) !important;
    transition:--dfy-amb-l 1.2s ease, --dfy-amb-r 1.2s ease;
  }
  #dfy-toolbar::before{
    content:"" !important; position:absolute !important; z-index:-1 !important;
    inset:-58px -52px !important; border-radius:999px !important;
    filter:blur(38px) saturate(130%) !important; pointer-events:none !important;
    opacity:.85 !important; mix-blend-mode:screen !important;
    background:
      radial-gradient(52% 150% at 18% 50%, var(--dfy-amb-l), transparent 72%),
      radial-gradient(52% 150% at 82% 50%, var(--dfy-amb-r), transparent 72%),
      radial-gradient(66% 130% at 50% 50%, var(--dfy-amb-c), transparent 78%) !important;
    animation:dfyAmbient 9s ease-in-out infinite alternate !important;
  }
  @keyframes dfyAmbient{ from{transform:scale(1);opacity:.72} to{transform:scale(1.045,1.10);opacity:.92} }
  /* 边缘流光 rim：conic 光沿边框流动，只亮边、不糊面 */
  #dfy-toolbar::after{
    content:"" !important; position:absolute !important; inset:0 !important;
    border-radius:inherit !important; padding:1px !important; pointer-events:none !important;
    background:conic-gradient(from var(--dfy-ang) at 50% 50%,
      rgba(255,255,255,.05), var(--dfy-amb-l) 18%, rgba(255,255,255,.55) 30%,
      rgba(255,255,255,.05) 46%, var(--dfy-amb-r) 66%, rgba(255,255,255,.42) 80%,
      rgba(255,255,255,.05)) !important;
    -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0) !important;
    -webkit-mask-composite:xor !important; mask-composite:exclude !important;
    animation:dfyRim 14s linear infinite !important; opacity:.85 !important;
  }
  @keyframes dfyRim{ to{ --dfy-ang:360deg; } }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      radial-gradient(340px 120px at var(--dfy-lx,50%) var(--dfy-ly,-60%), rgba(255,255,255,.55), rgba(255,255,255,0) 70%),
      linear-gradient(180deg, rgba(255,255,255,.42), rgba(255,255,255,.14) 45%, rgba(0,0,0,.02)),
      rgba(246,248,250,var(--dfy-alpha-l,.60)) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.95), inset 0 -1px 0 rgba(0,0,0,.06),
      0 16px 40px rgba(31,38,52,.18), 0 3px 10px rgba(31,38,52,.10),
      0 6px 42px -6px var(--dfy-amb-l), 0 6px 42px -6px var(--dfy-amb-r) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]::before{ mix-blend-mode:normal !important; opacity:.65 !important; }
  @media (prefers-reduced-motion: reduce){
    #dfy-toolbar::before,#dfy-toolbar::after{ animation:none !important; }
  }

  /* ===== v4.9.1 沉浸光感重做（查公开做法后落地）=====
     Apple liquid glass 分层（dev.to / GitHub liquid-glass skill）：
       tint 半透底 + backdrop blur/saturate/brightness + 不对称镜面边
       （顶边最亮、侧边次之、底边微光）+ 斜向 sheen + 单通道折射。
     HarmonyOS 沉浸光感（华为开发者/掘金）：材质滤镜+折射+高光+阴影多层，
       底下内容透出；材质分级 ULTRA_THIN 工具栏 / ULTRA_THICK 弹窗；
       按压触点光晕、流光、智能反色（深浅主题）。
     v4.9 病根：环境色采样到深色背景（近黑）直接当光晕色，等于没光；
       且 alpha .58 在深底上就是实心黑条。v4.9.1：JS 把环境色提亮到
       可见明度/饱和，alpha 映射下调真通透，光晕同时进表面 tint。 */
  #dfy-toolbar{
    --dfy-amb-l:rgba(37,211,102,.55); --dfy-amb-r:rgba(64,156,255,.50);
    --dfy-amb-l-soft:rgba(37,211,102,.20); --dfy-amb-r-soft:rgba(64,156,255,.18);
    --dfy-amb-c:rgba(190,220,255,.26);
    -webkit-backdrop-filter:blur(var(--dfy-blur,16px)) saturate(var(--dfy-sat,160%)) brightness(1.08) !important;
    backdrop-filter:blur(var(--dfy-blur,16px)) saturate(var(--dfy-sat,160%)) brightness(1.08) !important;
    background:
      radial-gradient(430px 150px at var(--dfy-lx,50%) -80%, rgba(255,255,255,.22), rgba(255,255,255,0) 70%),
      radial-gradient(58% 190% at 6% 50%, var(--dfy-amb-l-soft), rgba(0,0,0,0) 72%),
      radial-gradient(58% 190% at 94% 50%, var(--dfy-amb-r-soft), rgba(0,0,0,0) 72%),
      linear-gradient(115deg, rgba(255,255,255,.13), rgba(255,255,255,0) 42%),
      linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,.03) 45%, rgba(0,0,0,.10)),
      rgba(19,23,27,var(--dfy-alpha,.44)) !important;
    border:1px solid rgba(255,255,255,.30) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.68),
      inset 0 -1px 0 rgba(255,255,255,.20),
      inset 1px 0 0 rgba(255,255,255,.22),
      inset -1px 0 0 rgba(255,255,255,.22),
      inset 0 -16px 24px rgba(0,0,0,.16),
      0 18px 44px rgba(0,0,0,.36), 0 4px 14px rgba(0,0,0,.22),
      0 10px 46px -8px var(--dfy-amb-l), 0 10px 46px -8px var(--dfy-amb-r) !important;
  }
  html.dfy-refract #dfy-toolbar{
    -webkit-backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,15px)) saturate(var(--dfy-sat,158%)) brightness(1.07) !important;
    backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,15px)) saturate(var(--dfy-sat,158%)) brightness(1.07) !important;
  }
  /* 环境光漫溢：大范围、低饱和色光从工具栏向外渗，颜色随内容（JS 提亮后） */
  #dfy-toolbar::before{
    inset:-72px -64px !important; filter:blur(44px) saturate(135%) !important;
    opacity:1 !important; mix-blend-mode:normal !important;
    background:
      radial-gradient(50% 155% at 16% 50%, var(--dfy-amb-l), rgba(0,0,0,0) 74%),
      radial-gradient(50% 155% at 84% 50%, var(--dfy-amb-r), rgba(0,0,0,0) 74%),
      radial-gradient(64% 135% at 50% 50%, var(--dfy-amb-c), rgba(0,0,0,0) 80%) !important;
  }
  /* 边缘流光 rim：光沿玻璃边流动，顶边恒亮（镜面），无 RGB 色散=无彩虹 */
  #dfy-toolbar::after{
    opacity:1 !important;
    background:conic-gradient(from var(--dfy-ang) at 50% 50%,
      rgba(255,255,255,.10), var(--dfy-amb-l) 16%, rgba(255,255,255,.85) 29%,
      rgba(255,255,255,.10) 45%, var(--dfy-amb-r) 65%, rgba(255,255,255,.65) 79%,
      rgba(255,255,255,.10)) !important;
  }
  /* 按压触点光晕（HarmonyOS interactive / lightEffect） */
  #dfy-toolbar > button:active::after{ opacity:.85 !important; }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      radial-gradient(430px 150px at var(--dfy-lx,50%) -80%, rgba(255,255,255,.65), rgba(255,255,255,0) 70%),
      radial-gradient(58% 190% at 6% 50%, var(--dfy-amb-l-soft), rgba(0,0,0,0) 72%),
      radial-gradient(58% 190% at 94% 50%, var(--dfy-amb-r-soft), rgba(0,0,0,0) 72%),
      linear-gradient(115deg, rgba(255,255,255,.45), rgba(255,255,255,0) 42%),
      linear-gradient(180deg, rgba(255,255,255,.40), rgba(255,255,255,.12) 45%, rgba(0,0,0,.03)),
      rgba(244,247,250,var(--dfy-alpha-l,.47)) !important;
    border:1px solid rgba(255,255,255,.78) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.98),
      inset 0 -1px 0 rgba(0,0,0,.08),
      inset 1px 0 0 rgba(255,255,255,.65),
      inset -1px 0 0 rgba(255,255,255,.65),
      0 18px 44px rgba(31,38,52,.20), 0 4px 14px rgba(31,38,52,.12),
      0 10px 46px -8px var(--dfy-amb-l), 0 10px 46px -8px var(--dfy-amb-r) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]::before{ opacity:.72 !important; }
  /* PI/话术 ULTRA_THICK 实色可读不变（上方 v4.8 规则继续生效） */

  /* ===== v4.9.2 华为沉浸光感：光随指动 + 按压触点光晕 =====
     鼠标经过工具栏：一团柔光在玻璃表面平滑跟随指针（JS 惯性插值，
     不是跳变），经过哪个按钮哪个按钮被照亮；移开光慢慢熄灭。
     点击按钮：触点处光晕涟漪扩散 + 按压发光。无色散、无彩虹。 */
  #dfy-toolbar{ --dfy-px:50%; --dfy-py:50%; --dfy-light-o:0; }
  #dfy-toolbar .dfy-light-spot{
    position:absolute; inset:0; border-radius:inherit; pointer-events:none; z-index:4;
    opacity:var(--dfy-light-o); transition:opacity .38s ease;
    background:
      radial-gradient(190px circle at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.34), rgba(255,255,255,.13) 38%, rgba(255,255,255,0) 68%),
      radial-gradient(320px circle at var(--dfy-px) var(--dfy-py),
        var(--dfy-amb-l-soft,rgba(37,211,102,.20)), rgba(0,0,0,0) 70%);
    mix-blend-mode:screen;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-light-spot{
    mix-blend-mode:normal;
    background:
      radial-gradient(190px circle at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.75), rgba(255,255,255,.28) 38%, rgba(255,255,255,0) 68%),
      radial-gradient(320px circle at var(--dfy-px) var(--dfy-py),
        var(--dfy-amb-r-soft,rgba(64,156,255,.18)), rgba(0,0,0,0) 70%);
  }
  /* 每个按钮被光照到：悬停透光（光心跟随指针在按钮内的位置） */
  #dfy-toolbar button:not(.dfy-lang-opt){
    position:relative; overflow:hidden;
  }
  #dfy-toolbar button:not(.dfy-lang-opt)::after{
    content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none; z-index:1;
    background:radial-gradient(90px circle at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.55), rgba(255,255,255,.18) 45%, rgba(255,255,255,0) 72%) !important;
    opacity:0; transition:opacity .25s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] button:not(.dfy-lang-opt)::after{
    background:radial-gradient(90px circle at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.95), rgba(255,255,255,.35) 45%, rgba(255,255,255,0) 72%) !important;
  }
  #dfy-toolbar button:not(.dfy-lang-opt):hover::after{ opacity:1 !important; }
  /* 按压发光：点下去按钮整体亮起 + 外溢柔光 */
  #dfy-toolbar button:not(.dfy-lang-opt):active{
    filter:brightness(1.14);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.65),
      inset 0 0 18px rgba(255,255,255,.35),
      0 0 22px rgba(255,255,255,.38), 0 0 34px var(--dfy-amb-l-soft,rgba(37,211,102,.20)) !important;
  }
  /* 触点涟漪：从点击处扩散的光晕 */
  @keyframes dfyRipple{
    0%{ transform:translate(-50%,-50%) scale(.15); opacity:.95; }
    55%{ opacity:.55; }
    100%{ transform:translate(-50%,-50%) scale(2.6); opacity:0; }
  }
  #dfy-toolbar .dfy-ripple{
    position:absolute; border-radius:50%; pointer-events:none; z-index:2;
    background:radial-gradient(circle,
      rgba(255,255,255,.85), rgba(255,255,255,.38) 42%, rgba(255,255,255,0) 70%);
    animation:dfyRipple .58s cubic-bezier(.22,.61,.36,1) forwards;
  }
  @media (prefers-reduced-motion: reduce){
    #dfy-toolbar .dfy-light-spot{ transition:none; }
    #dfy-toolbar .dfy-ripple{ animation-duration:.01s; }
  }

  /* v4.9.2 无白边：去掉工具栏白色描边/镜面边框线，玻璃边缘与背景
     无缝融合（沉浸感），只留柔和外阴影+环境光+光随指动。 */
  #dfy-toolbar{
    border:1px solid transparent !important;
    box-shadow:
      inset 0 -14px 22px rgba(0,0,0,.14),
      0 18px 44px rgba(0,0,0,.34), 0 4px 14px rgba(0,0,0,.20),
      0 10px 46px -8px var(--dfy-amb-l), 0 10px 46px -8px var(--dfy-amb-r) !important;
  }
  #dfy-toolbar::after{ opacity:0 !important; } /* 边缘流光描边一并去掉 */
  #dfy-toolbar[data-dfy-theme="light"]{
    border:1px solid transparent !important;
    box-shadow:
      inset 0 -12px 20px rgba(31,38,52,.07),
      0 18px 44px rgba(31,38,52,.18), 0 4px 14px rgba(31,38,52,.10),
      0 10px 46px -8px var(--dfy-amb-l), 0 10px 46px -8px var(--dfy-amb-r) !important;
  }
  #dfy-toolbar .dfy-settings-pop,#dfy-toolbar .dfy-lang-menu{
    border-color:transparent !important;
  }

  /* ===== v4.9.3 去固定光：环境光晕全撤，只留光随指动+点击涟漪 =====
     固定绿/蓝漫溢（::before）、彩色外发光、表面左右 tint、指针停留
     高光全部去掉；工具栏回归中性通透玻璃。鼠标经过才有光跟随，
     移开熄灭；点击按钮涟漪保留。 */
  #dfy-toolbar::before{ display:none !important; content:none !important;
    background:none !important; opacity:0 !important; animation:none !important; }
  #dfy-toolbar::after{ display:none !important; content:none !important;
    background:none !important; opacity:0 !important; animation:none !important; }
  #dfy-toolbar{
    background:
      linear-gradient(115deg, rgba(255,255,255,.10), rgba(255,255,255,0) 42%),
      linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,.02) 45%, rgba(0,0,0,.08)),
      rgba(19,23,27,var(--dfy-alpha,.44)) !important;
    box-shadow:
      inset 0 -14px 22px rgba(0,0,0,.14),
      0 18px 44px rgba(0,0,0,.34), 0 4px 14px rgba(0,0,0,.20) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      linear-gradient(115deg, rgba(255,255,255,.40), rgba(255,255,255,0) 42%),
      linear-gradient(180deg, rgba(255,255,255,.36), rgba(255,255,255,.10) 45%, rgba(0,0,0,.03)),
      rgba(244,247,250,var(--dfy-alpha-l,.47)) !important;
    box-shadow:
      inset 0 -12px 20px rgba(31,38,52,.07),
      0 18px 44px rgba(31,38,52,.18), 0 4px 14px rgba(31,38,52,.10) !important;
  }
  /* 跟随光改中性白光（去掉绿色环境色那层），只在鼠标经过时出现 */
  #dfy-toolbar .dfy-light-spot{
    background:radial-gradient(210px circle at var(--dfy-px) var(--dfy-py),
      rgba(255,255,255,.34), rgba(255,255,255,.12) 42%, rgba(255,255,255,0) 70%) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-light-spot{
    background:radial-gradient(210px circle at var(--dfy-px) var(--dfy-py),
      rgba(255,255,255,.80), rgba(255,255,255,.30) 42%, rgba(255,255,255,0) 70%) !important;
  }
  #dfy-toolbar button:not(.dfy-lang-opt):active{
    box-shadow:inset 0 1px 0 rgba(255,255,255,.65),
      inset 0 0 18px rgba(255,255,255,.35),
      0 0 22px rgba(255,255,255,.38) !important;
  }


  /* ===== v4.9.4 高级液态玻璃：真通透 + 漫反射悬停光 =====
     通透：tint 只留薄薄一层（alpha 默认≈.26），blur 收细，背景内容透出；
     漫反射：光是大范围低亮、多段平滑衰减的散射面，不是小光斑热点；
     无白边（border/inset 描边全撤）、无固定光（::before/::after 保持关）、
     无彩虹（单通道折射+适中饱和）。面板实色可读不变。 */
  #dfy-toolbar{
    -webkit-backdrop-filter:blur(var(--dfy-blur,12px)) saturate(var(--dfy-sat,142%)) brightness(1.06) !important;
    backdrop-filter:blur(var(--dfy-blur,12px)) saturate(var(--dfy-sat,142%)) brightness(1.06) !important;
    background:
      linear-gradient(180deg, rgba(255,255,255,.055), rgba(255,255,255,.012) 46%, rgba(0,0,0,.045)),
      rgba(16,20,24,var(--dfy-alpha,.26)) !important;
    border:1px solid transparent !important;
    box-shadow:
      inset 0 12px 18px -12px rgba(255,255,255,.14),
      inset 0 -14px 20px -12px rgba(0,0,0,.20),
      0 16px 40px rgba(0,0,0,.30), 0 3px 10px rgba(0,0,0,.18) !important;
  }
  html.dfy-refract #dfy-toolbar{
    -webkit-backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,12px)) saturate(var(--dfy-sat,142%)) brightness(1.06) !important;
    backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,12px)) saturate(var(--dfy-sat,142%)) brightness(1.06) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      linear-gradient(180deg, rgba(255,255,255,.30), rgba(255,255,255,.08) 46%, rgba(0,0,0,.02)),
      rgba(246,248,250,var(--dfy-alpha-l,.29)) !important;
    border:1px solid transparent !important;
    box-shadow:
      inset 0 12px 18px -12px rgba(255,255,255,.55),
      inset 0 -14px 20px -12px rgba(31,38,52,.10),
      0 16px 40px rgba(31,38,52,.16), 0 3px 10px rgba(31,38,52,.10) !important;
  }
  /* 主按钮：半透玻璃，不再实心白塑料 */
  #dfy-toolbar .dfy-go{
    background:linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,.20)) !important;
    color:#ffffff !important; border:1px solid transparent !important;
    box-shadow:inset 0 10px 14px -10px rgba(255,255,255,.45), 0 2px 8px rgba(0,0,0,.16) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-go{
    background:linear-gradient(180deg, rgba(28,28,32,.62), rgba(28,28,32,.50)) !important;
    color:#ffffff !important; border:1px solid transparent !important;
  }
  #dfy-toolbar .dfy-lang-btn{
    background:rgba(255,255,255,.07) !important; border:1px solid transparent !important;
    box-shadow:none !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-btn{ background:rgba(0,0,0,.045) !important; }
  /* 漫反射悬停光：整栏大椭圆散射面，多段衰减、无亮核 */
  #dfy-toolbar .dfy-light-spot{
    background:radial-gradient(460px 150px at var(--dfy-px) var(--dfy-py),
      rgba(255,255,255,.145) 0%, rgba(255,255,255,.105) 26%,
      rgba(255,255,255,.062) 48%, rgba(255,255,255,.028) 68%,
      rgba(255,255,255,0) 88%) !important;
    mix-blend-mode:screen; transition:opacity .45s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-light-spot{
    mix-blend-mode:normal;
    background:radial-gradient(460px 150px at var(--dfy-px) var(--dfy-py),
      rgba(255,255,255,.42) 0%, rgba(255,255,255,.30) 26%,
      rgba(255,255,255,.17) 48%, rgba(255,255,255,.07) 68%,
      rgba(255,255,255,0) 88%) !important;
  }
  /* 按钮漫反射：宽散射、低亮，不形成实心 pill */
  #dfy-toolbar button:not(.dfy-lang-opt)::after{
    background:radial-gradient(170px 90px at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.16) 0%, rgba(255,255,255,.10) 34%,
      rgba(255,255,255,.045) 58%, rgba(255,255,255,0) 84%) !important;
    transition:opacity .32s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] button:not(.dfy-lang-opt)::after{
    background:radial-gradient(170px 90px at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.55) 0%, rgba(255,255,255,.34) 34%,
      rgba(255,255,255,.15) 58%, rgba(255,255,255,0) 84%) !important;
  }
  #dfy-toolbar .dfy-auto:hover,#dfy-toolbar .dfy-update-btn:hover,
  #dfy-toolbar .dfy-phrase-btn:hover,#dfy-toolbar .dfy-pi-btn:hover,
  #dfy-toolbar .dfy-lang-btn:hover{ background:rgba(255,255,255,.045) !important; }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-auto:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-update-btn:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-phrase-btn:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-pi-btn:hover,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-btn:hover{ background:rgba(0,0,0,.035) !important; }
  /* 点击漫反射涟漪：低亮宽扩散 */
  #dfy-toolbar .dfy-ripple{
    background:radial-gradient(circle,
      rgba(255,255,255,.34), rgba(255,255,255,.16) 42%, rgba(255,255,255,0) 72%) !important;
  }
  #dfy-toolbar button:not(.dfy-lang-opt):active{
    filter:brightness(1.06);
    box-shadow:inset 0 0 22px rgba(255,255,255,.14) !important;
  }

  /* ===== v4.9.5 参考图级清透液态玻璃 + 指针漫射光 =====
     对照参考：背景图案清晰透出（tint 极薄、blur 轻），玻璃只有
     顶部镜面 sheen 与底部微暗；沉浸光是漫射面——指针处最强、
     向四周多段平滑衰减（核心层+中层+宽层叠加），移开熄灭。
     无白边、无固定光、无彩虹；PI/话术实色可读不变。 */
  #dfy-toolbar{
    -webkit-backdrop-filter:blur(var(--dfy-blur,7px)) saturate(var(--dfy-sat,160%)) brightness(var(--dfy-bright,1.08)) !important;
    backdrop-filter:blur(var(--dfy-blur,7px)) saturate(var(--dfy-sat,160%)) brightness(var(--dfy-bright,1.08)) !important;
    background:
      linear-gradient(180deg, rgba(255,255,255,.10), rgba(255,255,255,.02) 42%, rgba(0,0,0,.10)),
      rgba(14,18,22,var(--dfy-alpha,.15)) !important;
    border:1px solid transparent !important;
    box-shadow:
      inset 0 14px 20px -14px rgba(255,255,255,.28),
      inset 0 -16px 22px -14px rgba(0,0,0,.30),
      0 18px 44px rgba(0,0,0,.32), 0 4px 12px rgba(0,0,0,.20) !important;
    text-shadow:0 1px 6px rgba(0,0,0,.45);
  }
  html.dfy-refract #dfy-toolbar{
    -webkit-backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,7px)) saturate(var(--dfy-sat,160%)) brightness(var(--dfy-bright,1.08)) !important;
    backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,7px)) saturate(var(--dfy-sat,160%)) brightness(var(--dfy-bright,1.08)) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,.10) 42%, rgba(0,0,0,.03)),
      rgba(246,248,250,var(--dfy-alpha-l,.18)) !important;
    box-shadow:
      inset 0 14px 20px -14px rgba(255,255,255,.65),
      inset 0 -16px 22px -14px rgba(31,38,52,.14),
      0 18px 44px rgba(31,38,52,.18), 0 4px 12px rgba(31,38,52,.10) !important;
    text-shadow:none;
  }
  #dfy-toolbar .dfy-go{
    background:linear-gradient(180deg, rgba(255,255,255,.30), rgba(255,255,255,.16)) !important;
  }
  /* 指针漫射光：三层叠加，指针处最强、向外衰减到无 */
  #dfy-toolbar .dfy-light-spot{
    background:
      radial-gradient(200px 96px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.40) 0%, rgba(255,255,255,.26) 34%,
        rgba(255,255,255,.10) 62%, rgba(255,255,255,0) 86%),
      radial-gradient(420px 170px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.22) 0%, rgba(255,255,255,.13) 36%,
        rgba(255,255,255,.05) 64%, rgba(255,255,255,0) 90%),
      radial-gradient(680px 240px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.10) 0%, rgba(255,255,255,.045) 48%,
        rgba(255,255,255,0) 88%) !important;
    mix-blend-mode:screen; transition:opacity .4s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-light-spot{
    mix-blend-mode:normal;
    background:
      radial-gradient(200px 96px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.85) 0%, rgba(255,255,255,.55) 34%,
        rgba(255,255,255,.22) 62%, rgba(255,255,255,0) 86%),
      radial-gradient(420px 170px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.50) 0%, rgba(255,255,255,.30) 36%,
        rgba(255,255,255,.12) 64%, rgba(255,255,255,0) 90%) !important;
  }
  /* 按钮透光同步加强：光心在指针处最亮 */
  #dfy-toolbar button:not(.dfy-lang-opt)::after{
    background:radial-gradient(150px 84px at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.34) 0%, rgba(255,255,255,.18) 36%,
      rgba(255,255,255,.06) 62%, rgba(255,255,255,0) 86%) !important;
  }
  #dfy-toolbar .dfy-ripple{
    background:radial-gradient(circle,
      rgba(255,255,255,.55), rgba(255,255,255,.24) 42%, rgba(255,255,255,0) 72%) !important;
  }

  /* v4.9.5 苹果字体：SF Pro / PingFang SC 栈 + 精细字重 */
  #dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-customers,#dfy-toast,.dfy-translation{
    font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display",
      "PingFang SC","Hiragino Sans GB","Microsoft YaHei","Segoe UI",sans-serif !important;
    -webkit-font-smoothing:antialiased; -moz-osx-font-smoothing:grayscale;
    text-rendering:optimizeLegibility; font-optical-sizing:auto;
    letter-spacing:0; font-feature-settings:"kern" 1,"liga" 1;
  }
  #dfy-toolbar{ font-weight:500; }
  #dfy-toolbar .dfy-go{ font-weight:600; letter-spacing:.01em; }
  #dfy-toolbar .dfy-lang-btn,#dfy-toolbar .dfy-phrase-btn,#dfy-toolbar .dfy-pi-btn{ font-weight:500; }
  #dfy-toolbar .dfy-auto,#dfy-toolbar .dfy-update-btn{ font-weight:400; }
  #dfy-toolbar .dfy-auto.dfy-on,#dfy-toolbar .dfy-update-btn.dfy-has-new{ font-weight:500; }
  #dfy-phrases .dfy-phrase-title,#dfy-pi .dfy-pi-title{ font-weight:600; letter-spacing:-.01em; }
  #dfy-toolbar input,#dfy-toolbar textarea,#dfy-phrases input,#dfy-pi input,#dfy-pi textarea{
    font-family:inherit !important; font-weight:400;
  }

  /* ===== v4.9.7 悬停光域缩小：左右约两个按钮宽 =====
     用户反馈光的区域太大（整栏发亮）：总宽收至≈210px，只覆盖指针
     左右各约一个按钮；三层多段衰减，光核仍最亮。无白边、无固定光、
     无彩虹；PI/话术实色可读不变。 */
  #dfy-toolbar .dfy-light-spot{
    background:
      radial-gradient(86px 54px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.66) 0%, rgba(255,255,255,.46) 30%,
        rgba(255,255,255,.18) 58%, rgba(255,255,255,0) 92%),
      radial-gradient(150px 82px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.30) 0%, rgba(255,255,255,.16) 42%,
        rgba(255,255,255,.05) 70%, rgba(255,255,255,0) 94%),
      radial-gradient(210px 104px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.12) 0%, rgba(255,255,255,.05) 48%,
        rgba(255,255,255,0) 92%) !important;
    mix-blend-mode:screen; transition:opacity .32s ease;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-light-spot{
    mix-blend-mode:normal;
    background:
      radial-gradient(86px 54px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.98) 0%, rgba(255,255,255,.80) 32%,
        rgba(255,255,255,.34) 62%, rgba(255,255,255,0) 94%),
      radial-gradient(150px 82px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.56) 0%, rgba(255,255,255,.26) 46%,
        rgba(255,255,255,0) 92%),
      radial-gradient(210px 104px at var(--dfy-px) var(--dfy-py),
        rgba(255,255,255,.24) 0%, rgba(255,255,255,.08) 52%,
        rgba(255,255,255,0) 94%) !important;
  }
  /* 按钮透光同步收窄 */
  #dfy-toolbar button:not(.dfy-lang-opt)::after{
    background:radial-gradient(84px 54px at var(--dfy-mx,50%) var(--dfy-my,50%),
      rgba(255,255,255,.56) 0%, rgba(255,255,255,.32) 32%,
      rgba(255,255,255,.10) 60%, rgba(255,255,255,0) 90%) !important;
  }
  #dfy-toolbar button:not(.dfy-lang-opt):active{
    filter:brightness(1.10);
    box-shadow:inset 0 0 22px rgba(255,255,255,.22) !important;
  }
  #dfy-toolbar .dfy-ripple{
    background:radial-gradient(circle,
      rgba(255,255,255,.72), rgba(255,255,255,.38) 38%,
      rgba(255,255,255,.12) 62%, rgba(255,255,255,0) 78%) !important;
  }

  /* ===== v4.9.9 玻璃通透质感终版精修 =====
     清透液态玻璃：tint 极薄、细 blur、饱和/对比微提让背景透出仍鲜活；
     顶部镜面 sheen + 底部沉影 + 分层柔影塑厚度，无白边、无固定光、
     无彩虹；漫射光保持小区域（210px），PI/话术实色可读不变。 */
  #dfy-toolbar{
    -webkit-backdrop-filter:blur(var(--dfy-blur,6px)) saturate(var(--dfy-sat,165%)) brightness(var(--dfy-bright,1.10)) contrast(1.04) !important;
    backdrop-filter:blur(var(--dfy-blur,6px)) saturate(var(--dfy-sat,165%)) brightness(var(--dfy-bright,1.10)) contrast(1.04) !important;
    background:
      linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,.03) 38%, rgba(255,255,255,0) 62%, rgba(0,0,0,.12)),
      rgba(12,16,20,var(--dfy-alpha,.12)) !important;
    border:1px solid transparent !important;
    box-shadow:
      inset 0 18px 24px -18px rgba(255,255,255,.34),
      inset 0 -20px 26px -18px rgba(0,0,0,.34),
      inset 14px 0 22px -18px rgba(255,255,255,.10),
      inset -14px 0 22px -18px rgba(0,0,0,.14),
      0 22px 52px rgba(0,0,0,.34), 0 6px 16px rgba(0,0,0,.20) !important;
  }
  html.dfy-refract #dfy-toolbar{
    -webkit-backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,6px)) saturate(var(--dfy-sat,165%)) brightness(var(--dfy-bright,1.10)) contrast(1.04) !important;
    backdrop-filter:url(#dfy-glass-bar) blur(var(--dfy-blur,6px)) saturate(var(--dfy-sat,165%)) brightness(var(--dfy-bright,1.10)) contrast(1.04) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    background:
      linear-gradient(180deg, rgba(255,255,255,.38), rgba(255,255,255,.12) 40%, rgba(255,255,255,.02) 64%, rgba(31,38,52,.04)),
      rgba(246,248,250,var(--dfy-alpha-l,.15)) !important;
    box-shadow:
      inset 0 18px 24px -18px rgba(255,255,255,.72),
      inset 0 -20px 26px -18px rgba(31,38,52,.16),
      0 22px 52px rgba(31,38,52,.18), 0 6px 16px rgba(31,38,52,.10) !important;
  }
  #dfy-toolbar .dfy-go{
    background:linear-gradient(180deg, rgba(255,255,255,.34), rgba(255,255,255,.17)) !important;
    box-shadow:inset 0 10px 14px -10px rgba(255,255,255,.55), inset 0 -10px 14px -10px rgba(0,0,0,.16) !important;
  }

  /* ===== v5.2 厚玻璃质感：边缘厚度+内折射+底部柔影，通透不塑料、无白边无彩虹 ===== */
  #dfy-toolbar{
    height:42px !important; max-height:42px !important; padding:5px 7px !important;
    border-radius:23px !important;
    border:1px solid rgba(255,255,255,.13) !important;
    background:
      linear-gradient(180deg, rgba(255,255,255,.20), rgba(255,255,255,.05) 34%, rgba(255,255,255,0) 55%, rgba(170,200,235,.10) 88%, rgba(255,255,255,.14)),
      radial-gradient(130% 220% at 8% -60%, rgba(255,255,255,.22), rgba(255,255,255,0) 52%),
      radial-gradient(90% 200% at 96% 150%, rgba(165,195,235,.16), rgba(165,195,235,0) 58%),
      rgba(12,16,20,var(--dfy-alpha,.12)) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.42),
      inset 0 2px 4px rgba(255,255,255,.16),
      inset 0 12px 20px -14px rgba(255,255,255,.42),
      inset 1px 0 3px rgba(255,255,255,.15),
      inset -1px 0 3px rgba(175,200,235,.14),
      inset 0 -1px 0 rgba(0,0,0,.30),
      inset 0 -4px 8px rgba(0,0,0,.20),
      inset 0 -14px 22px -14px rgba(160,195,235,.26),
      0 1px 2px rgba(0,0,0,.20),
      0 6px 16px rgba(0,0,0,.24),
      0 20px 42px rgba(0,0,0,.32),
      0 38px 68px -20px rgba(0,0,0,.38) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    border:1px solid rgba(255,255,255,.50) !important;
    background:
      linear-gradient(180deg, rgba(255,255,255,.52), rgba(255,255,255,.16) 34%, rgba(255,255,255,.02) 56%, rgba(150,180,220,.12) 88%, rgba(255,255,255,.34)),
      radial-gradient(130% 220% at 8% -60%, rgba(255,255,255,.55), rgba(255,255,255,0) 52%),
      radial-gradient(90% 200% at 96% 150%, rgba(140,175,220,.18), rgba(140,175,220,0) 58%),
      rgba(246,248,250,var(--dfy-alpha-l,.15)) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.85),
      inset 0 2px 4px rgba(255,255,255,.45),
      inset 0 12px 20px -14px rgba(255,255,255,.75),
      inset 1px 0 3px rgba(255,255,255,.55),
      inset -1px 0 3px rgba(120,150,190,.20),
      inset 0 -1px 0 rgba(35,50,80,.20),
      inset 0 -4px 8px rgba(35,50,80,.12),
      inset 0 -14px 22px -14px rgba(130,170,225,.30),
      0 0 0 1px rgba(30,45,75,.07),
      0 1px 2px rgba(30,45,75,.12),
      0 6px 16px rgba(30,45,75,.14),
      0 20px 42px rgba(30,45,75,.20),
      0 38px 68px -20px rgba(30,45,75,.26) !important;
  }
  #dfy-toolbar .dfy-lang-btn,#dfy-toolbar .dfy-phrase-btn,#dfy-toolbar .dfy-pi-btn,
  #dfy-toolbar .dfy-cust-btn,#dfy-toolbar .dfy-go{
    box-shadow:inset 0 1px 0 rgba(255,255,255,.28), inset 0 -6px 10px -7px rgba(0,0,0,.35),
      inset 1px 0 2px rgba(255,255,255,.10), 0 2px 7px rgba(0,0,0,.16);
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-btn,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-phrase-btn,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-pi-btn,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-cust-btn,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-go{
    box-shadow:inset 0 1px 0 rgba(255,255,255,.75), inset 0 -6px 10px -7px rgba(35,50,80,.28),
      inset 1px 0 2px rgba(255,255,255,.45), 0 2px 7px rgba(30,45,75,.13);
  }
  /* 客户入口 + 到期徽标 */
  #dfy-toolbar .dfy-cust-btn{
    appearance:none; flex:none; position:relative; border:none; background:transparent;
    color:var(--dfy-text); padding:6px 9px; border-radius:999px; font-size:12px;
    font-weight:500; cursor:pointer; white-space:nowrap; font-family:inherit;
    display:inline-flex; align-items:center; gap:5px;
    transition:background .18s ease, transform .12s ease;
  }
  #dfy-toolbar .dfy-cust-btn:hover{ background:var(--dfy-hover); }
  #dfy-toolbar .dfy-cust-btn:active{ transform:scale(.97); }
  #dfy-toolbar .dfy-cust-btn.dfy-open{ background:rgba(127,127,127,.30); color:var(--dfy-text); font-weight:600; }
  #dfy-toolbar.dfy-collapsed .dfy-cust-btn{ display:none; }
  #dfy-toolbar .dfy-cust-badge{
    display:none; min-width:17px; height:17px; padding:0 5px; box-sizing:border-box;
    border-radius:999px; background:linear-gradient(180deg,#f0564f,#d93a35); color:#fff;
    font-size:10.5px; font-weight:700; line-height:17px; text-align:center;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.45), inset 0 -4px 7px -4px rgba(0,0,0,.45),
      0 2px 6px rgba(180,30,25,.45); text-shadow:none;
  }
  #dfy-toolbar .dfy-cust-badge.dfy-show{ display:inline-block; }
  /* 面板边缘厚度：实色可读不变，只加细腻内 bevel 与分层柔影 */
  #dfy-phrases,#dfy-pi,#dfy-customers{
    border-radius:22px !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.30),
      inset 0 14px 24px -18px rgba(255,255,255,.30),
      inset 1px 0 3px rgba(255,255,255,.10),
      inset -1px 0 3px rgba(175,200,235,.10),
      inset 0 -1px 0 rgba(0,0,0,.38),
      inset 0 -16px 28px -18px rgba(0,0,0,.42),
      0 2px 6px rgba(0,0,0,.24),
      0 18px 44px rgba(0,0,0,.38),
      0 42px 80px -24px rgba(0,0,0,.44) !important;
  }
  #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"],
  #dfy-customers[data-dfy-theme="light"]{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.95),
      inset 0 14px 24px -18px rgba(255,255,255,.80),
      inset 1px 0 3px rgba(255,255,255,.55),
      inset -1px 0 3px rgba(120,150,190,.16),
      inset 0 -1px 0 rgba(35,50,80,.16),
      inset 0 -16px 28px -18px rgba(35,50,80,.20),
      0 0 0 1px rgba(30,45,75,.07),
      0 2px 6px rgba(30,45,75,.10),
      0 18px 44px rgba(30,45,75,.20),
      0 42px 80px -24px rgba(30,45,75,.28) !important;
  }
  /* ===== v5.5.1 玻璃厚度再加强：像厚玻璃板——双层斜面高光（顶边亮线+
     次层柔光）、左右侧壁内折射、底部透光边+内沉影、层叠外投影；
     通透度固定最满，无彩虹纹、无白边、无塑料/灰蒙，面板实底可读不变 ===== */
  #dfy-toolbar{
    border:1px solid rgba(255,255,255,.17) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.58),
      inset 0 2px 3px rgba(255,255,255,.24),
      inset 0 6px 10px -6px rgba(255,255,255,.34),
      inset 0 16px 24px -16px rgba(255,255,255,.46),
      inset 2px 0 5px -2px rgba(255,255,255,.26),
      inset -2px 0 5px -2px rgba(168,198,235,.24),
      inset 10px 0 18px -14px rgba(255,255,255,.20),
      inset -10px 0 18px -14px rgba(150,185,228,.20),
      inset 0 -1px 0 rgba(190,215,245,.34),
      inset 0 -3px 6px -2px rgba(165,198,238,.30),
      inset 0 -10px 18px -10px rgba(0,0,0,.34),
      inset 0 -18px 26px -16px rgba(150,188,232,.30),
      0 1px 2px rgba(0,0,0,.26),
      0 4px 10px rgba(0,0,0,.24),
      0 12px 28px rgba(0,0,0,.30),
      0 28px 56px -14px rgba(0,0,0,.42),
      0 48px 84px -30px rgba(0,0,0,.46) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"]{
    border:1px solid rgba(255,255,255,.55) !important;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.98),
      inset 0 2px 3px rgba(255,255,255,.62),
      inset 0 6px 10px -6px rgba(255,255,255,.70),
      inset 0 16px 24px -16px rgba(255,255,255,.85),
      inset 2px 0 5px -2px rgba(255,255,255,.75),
      inset -2px 0 5px -2px rgba(110,145,190,.30),
      inset 10px 0 18px -14px rgba(255,255,255,.55),
      inset -10px 0 18px -14px rgba(120,160,210,.26),
      inset 0 -1px 0 rgba(120,160,210,.38),
      inset 0 -3px 6px -2px rgba(130,170,225,.34),
      inset 0 -10px 18px -10px rgba(35,50,80,.18),
      inset 0 -18px 26px -16px rgba(120,165,225,.36),
      0 0 0 1px rgba(30,45,75,.08),
      0 1px 2px rgba(30,45,75,.16),
      0 4px 10px rgba(30,45,75,.16),
      0 12px 28px rgba(30,45,75,.20),
      0 28px 56px -14px rgba(30,45,75,.28),
      0 48px 84px -30px rgba(30,45,75,.32) !important;
  }
  #dfy-toolbar .dfy-settings-pop,#dfy-toolbar .dfy-lang-menu{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.52),
      inset 0 2px 4px rgba(255,255,255,.20),
      inset 0 18px 28px -20px rgba(255,255,255,.40),
      inset 2px 0 6px -3px rgba(255,255,255,.22),
      inset -2px 0 6px -3px rgba(168,198,235,.20),
      inset 0 -1px 0 rgba(190,215,245,.30),
      inset 0 -4px 9px -3px rgba(165,198,238,.26),
      inset 0 -20px 32px -20px rgba(0,0,0,.36),
      0 2px 6px rgba(0,0,0,.28),
      0 14px 36px rgba(0,0,0,.36),
      0 34px 72px -20px rgba(0,0,0,.48) !important;
  }
  #dfy-toolbar[data-dfy-theme="light"] .dfy-settings-pop,
  #dfy-toolbar[data-dfy-theme="light"] .dfy-lang-menu{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.98),
      inset 0 2px 4px rgba(255,255,255,.55),
      inset 0 18px 28px -20px rgba(255,255,255,.85),
      inset 2px 0 6px -3px rgba(255,255,255,.65),
      inset -2px 0 6px -3px rgba(110,145,190,.24),
      inset 0 -1px 0 rgba(120,160,210,.34),
      inset 0 -4px 9px -3px rgba(130,170,225,.30),
      inset 0 -20px 32px -20px rgba(35,50,80,.22),
      0 0 0 1px rgba(30,45,75,.08),
      0 2px 6px rgba(30,45,75,.14),
      0 14px 36px rgba(30,45,75,.22),
      0 34px 72px -20px rgba(30,45,75,.32) !important;
  }
  #dfy-phrases,#dfy-pi,#dfy-customers{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.42),
      inset 0 2px 4px rgba(255,255,255,.16),
      inset 0 18px 28px -20px rgba(255,255,255,.38),
      inset 2px 0 6px -3px rgba(255,255,255,.18),
      inset -2px 0 6px -3px rgba(168,198,235,.16),
      inset 0 -1px 0 rgba(190,215,245,.26),
      inset 0 -4px 9px -3px rgba(165,198,238,.22),
      inset 0 -22px 34px -20px rgba(0,0,0,.48),
      0 2px 6px rgba(0,0,0,.30),
      0 18px 48px rgba(0,0,0,.42),
      0 48px 92px -28px rgba(0,0,0,.52) !important;
  }
  #dfy-phrases[data-dfy-theme="light"],#dfy-pi[data-dfy-theme="light"],
  #dfy-customers[data-dfy-theme="light"]{
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,.98),
      inset 0 2px 4px rgba(255,255,255,.50),
      inset 0 18px 28px -20px rgba(255,255,255,.85),
      inset 2px 0 6px -3px rgba(255,255,255,.60),
      inset -2px 0 6px -3px rgba(110,145,190,.20),
      inset 0 -1px 0 rgba(120,160,210,.30),
      inset 0 -4px 9px -3px rgba(130,170,225,.26),
      inset 0 -22px 34px -20px rgba(35,50,80,.26),
      0 0 0 1px rgba(30,45,75,.08),
      0 2px 6px rgba(30,45,75,.14),
      0 18px 48px rgba(30,45,75,.24),
      0 48px 92px -28px rgba(30,45,75,.34) !important;
  }
  /* ---------- v5.2 客户卡面板（实色高对比，风格同话术/PI） ---------- */
  #dfy-customers{
    --dfy-p-text:#f5f5f7; --dfy-p-sub:#a8a8ae;
    --dfy-p-item:rgba(255,255,255,.055); --dfy-p-item-hover:rgba(255,255,255,.10);
    --dfy-p-input:rgba(255,255,255,.075); --dfy-p-line:rgba(255,255,255,.13);
    --dfy-p-focus:rgba(255,255,255,.45);
    --dfy-p-inv-bg:linear-gradient(180deg, rgba(255,255,255,.97), rgba(230,235,243,.88));
    --dfy-p-inv-text:#17181c;
    position:fixed; z-index:9998; display:none; flex-direction:column; box-sizing:border-box;
    width:min(94vw,560px); max-height:min(80vh,740px);
    background:#1b1b1e; color:var(--dfy-p-text);
    border:1px solid var(--dfy-p-line); font-size:13px;
    font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Segoe UI",sans-serif;
    animation:dfyGlassIn .25s ease-out; overflow:hidden;
  }
  #dfy-customers[data-dfy-theme="light"]{
    --dfy-p-text:#1d1d1f; --dfy-p-sub:#626268;
    --dfy-p-item:rgba(0,0,0,.038); --dfy-p-item-hover:rgba(0,0,0,.07);
    --dfy-p-input:rgba(0,0,0,.05); --dfy-p-line:rgba(0,0,0,.10);
    --dfy-p-focus:rgba(0,0,0,.40);
    --dfy-p-inv-bg:linear-gradient(180deg, rgba(58,60,66,.96), rgba(24,24,28,.94));
    --dfy-p-inv-text:#f5f5f7;
    background:#fafafc;
  }
  #dfy-customers.dfy-show{ display:flex; }
  #dfy-customers .dfy-c-head{ display:flex; align-items:center; gap:7px; padding:13px 14px 8px; flex:none; }
  #dfy-customers .dfy-c-title{ font-weight:600; font-size:14px; flex:1; }
  #dfy-customers .dfy-c-head button,#dfy-customers .dfy-c-tab,
  #dfy-customers .dfy-c-chip,#dfy-customers .dfy-c-mini{
    appearance:none; border:1px solid var(--dfy-p-line); background:transparent;
    color:var(--dfy-p-sub); padding:6px 11px; border-radius:999px; font-size:12px;
    font-weight:500; cursor:pointer; font-family:inherit; white-space:nowrap;
    transition:background .18s ease, color .18s ease;
  }
  #dfy-customers .dfy-c-head button:hover,#dfy-customers .dfy-c-tab:hover,
  #dfy-customers .dfy-c-chip:hover,#dfy-customers .dfy-c-mini:hover{
    background:var(--dfy-p-item-hover); color:var(--dfy-p-text);
  }
  #dfy-customers .dfy-c-close{ width:28px; height:28px; padding:0 !important; font-size:15px !important; }
  #dfy-customers .dfy-c-tabs{ display:flex; gap:6px; padding:0 14px 9px; flex:none; flex-wrap:wrap; }
  #dfy-customers .dfy-c-tab.dfy-active,#dfy-customers .dfy-c-chip.dfy-active{
    background:var(--dfy-p-inv-bg); color:var(--dfy-p-inv-text); border-color:transparent; font-weight:600;
  }
  #dfy-customers .dfy-c-body{ overflow-y:auto; padding:2px 14px 14px; }
  #dfy-customers .dfy-c-body::-webkit-scrollbar{ width:6px; }
  #dfy-customers .dfy-c-body::-webkit-scrollbar-thumb{ background:rgba(127,127,127,.40); border-radius:999px; }
  #dfy-customers .dfy-c-banner{
    padding:9px 12px; margin:4px 0 10px; border-radius:14px; line-height:1.5;
    background:var(--dfy-p-item); border:1px solid var(--dfy-p-line); font-size:12.5px;
  }
  #dfy-customers .dfy-c-banner b{ font-size:13.5px; }
  #dfy-customers .dfy-c-warn{ color:#e8a13a; }
  #dfy-customers[data-dfy-theme="light"] .dfy-c-warn{ color:#a86a00; }
  #dfy-customers .dfy-c-sec{ font-weight:600; font-size:11px; color:var(--dfy-p-sub); margin:13px 0 6px; letter-spacing:.08em; }
  #dfy-customers .dfy-c-grid{ display:grid; grid-template-columns:1fr 1fr; gap:7px; }
  #dfy-customers label{ display:flex; flex-direction:column; gap:3px; font-size:11px; color:var(--dfy-p-sub); }
  #dfy-customers label.dfy-c-wide{ grid-column:1 / -1; }
  #dfy-customers input,#dfy-customers textarea,#dfy-customers select{
    box-sizing:border-box; width:100%; border:1px solid var(--dfy-p-line);
    background:var(--dfy-p-input); color:var(--dfy-p-text); border-radius:10px;
    padding:7px 10px; font-size:12.5px; outline:none; font-family:inherit; resize:vertical;
    transition:border-color .18s ease; color-scheme:dark;
  }
  #dfy-customers[data-dfy-theme="light"] input,#dfy-customers[data-dfy-theme="light"] textarea,
  #dfy-customers[data-dfy-theme="light"] select{ color-scheme:light; }
  #dfy-customers input:focus,#dfy-customers textarea:focus,#dfy-customers select:focus{ border-color:var(--dfy-p-focus); }
  #dfy-customers input::placeholder,#dfy-customers textarea::placeholder{ color:var(--dfy-p-sub); }
  #dfy-customers .dfy-c-row{ display:flex; gap:6px; flex-wrap:wrap; align-items:center; margin:8px 0 2px; }
  #dfy-customers .dfy-c-actions{ display:flex; gap:7px; flex-wrap:wrap; margin-top:13px; }
  #dfy-customers .dfy-c-primary{
    appearance:none; border:none; background:var(--dfy-p-inv-bg); color:var(--dfy-p-inv-text);
    padding:8px 18px; border-radius:999px; font-size:12.5px; font-weight:600;
    cursor:pointer; font-family:inherit;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.5), 0 3px 10px rgba(0,0,0,.25);
  }
  #dfy-customers .dfy-c-primary:hover{ opacity:.9; }
  #dfy-customers .dfy-c-del{ color:#e0564f !important; }
  #dfy-customers .dfy-c-search{
    width:100%; border-radius:999px !important; padding:8px 14px !important; margin:2px 0 8px;
  }
  #dfy-customers .dfy-c-item{
    display:flex; gap:9px; align-items:flex-start; padding:10px 12px; margin:6px 0;
    background:var(--dfy-p-item); border:1px solid var(--dfy-p-line); border-radius:15px;
  }
  #dfy-customers .dfy-c-item.dfy-overdue{ border-color:rgba(224,86,79,.55); }
  #dfy-customers .dfy-c-item.dfy-today{ border-color:rgba(232,161,58,.60); }
  #dfy-customers .dfy-c-main{ flex:1; min-width:0; cursor:pointer; }
  #dfy-customers .dfy-c-name{ font-weight:600; font-size:13.5px; margin-bottom:2px; word-break:break-all; }
  #dfy-customers .dfy-c-meta{ color:var(--dfy-p-sub); font-size:12px; line-height:1.5; word-break:break-word; }
  #dfy-customers .dfy-c-due-over{ color:#e0564f; font-weight:600; }
  #dfy-customers .dfy-c-due-today{ color:#e8a13a; font-weight:600; }
  #dfy-customers[data-dfy-theme="light"] .dfy-c-due-today{ color:#a86a00; }
  #dfy-customers .dfy-c-acts{ display:flex; flex-direction:column; gap:4px; flex:none; }
  #dfy-customers .dfy-c-acts .dfy-c-mini{ padding:3px 10px; font-size:11px; }
  #dfy-customers .dfy-c-empty{ padding:20px; text-align:center; color:var(--dfy-p-sub); font-size:12.5px; line-height:1.6; }
  #dfy-customers .dfy-c-tl{ margin:6px 0 0; padding:0; list-style:none; }
  #dfy-customers .dfy-c-tl li{
    padding:7px 11px; margin:5px 0; border-radius:11px; font-size:12px; line-height:1.5;
    background:var(--dfy-p-item); border:1px solid var(--dfy-p-line); word-break:break-word;
  }
  #dfy-customers .dfy-c-tl .dfy-c-tl-at{ color:var(--dfy-p-sub); font-size:11px; margin-right:7px; }
  #dfy-customers .dfy-c-hint{ color:var(--dfy-p-sub); font-size:11px; line-height:1.55; margin-top:9px; }

`;
  function ensureStyle() {
    if (document.getElementById('dfy-style')) return;
    const st = document.createElement('style');
    st.id = 'dfy-style';
    st.textContent = DFY_CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  // 按元素实际底色亮度判深/浅（WhatsApp 主题不一定跟系统走）
  function themeOf(el) {
    for (let cur = el; cur; cur = cur.parentElement) {
      const m = (getComputedStyle(cur).backgroundColor || '')
        .match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (m && (m[4] === undefined || +m[4] > 0.05)) {
        const lum = 0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3];
        return lum < 128 ? 'dark' : 'light';
      }
    }
    return 'dark';
  }
  const DFY_ICON_SWAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h13l-3-3"/><path d="M20 17H7l3 3"/></svg>';
  const DFY_ICON_SPEAKER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>';

  const cache = new Map();       // key -> 译文
  const pending = new Map();     // key -> Promise（同文只请求一次）
  const failInfo = new Map();    // key -> {n, next} 失败退避，不反复请求
  const rowHash = new WeakMap(); // row -> 已处理正文hash
  const hashOf = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(36) + ':' + t.length; };
  // v5.6.6 强哈希（cyrb53 双路）：旧 hashOf 只有 32 位，长久缓存下撞键会把
  // 别的句子的译文锁死给这句；新条目用强哈希，旧条目靠 legacy 键迁移命中。
  const strongHashOf = (t) => {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) {
      const c = t.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36) + ':' + t.length;
  };
  // v5.6.6 长久缓存：同一句永远一个译法。以前只存 sessionStorage，关浏览器/
  // 隔天就清空重翻，大模型每次措辞不同（В Китае у вас как угодно 两天两译）。
  // 现存 chrome.storage.local（油猴版 localStorage 兜底），sessionStorage 只作
  // 同步镜像+旧版迁移来源。条数与体积双上限防配额爆：文字最近 1000 条/约2.5MB。
  const DFY_TEXT_CACHE_KEY = 'dfyCacheV566';
  const DFY_TEXT_CACHE_MAX = 1000;
  const DFY_TEXT_CACHE_BYTES = 2500000;
  function dfyDurableGet(key) {
    return new Promise((resolve) => {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get([key], (r) => {
            void (chrome.runtime && chrome.runtime.lastError);
            resolve(r && typeof r[key] === 'object' ? r[key] : null);
          });
          return;
        }
      } catch (e) { /* 走 localStorage */ }
      try { resolve(JSON.parse(localStorage.getItem(key) || 'null')); }
      catch (e) { resolve(null); }
    });
  }
  function dfyDurableSet(key, val) {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [key]: val },
          () => void (chrome.runtime && chrome.runtime.lastError));
        return;
      }
    } catch (e) { /* 走 localStorage */ }
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 配额满忽略 */ }
  }
  function dfyTrimEntries(map, maxItems, maxBytes) {
    let entries = [...map].slice(-maxItems);
    while (entries.length > 1 &&
        JSON.stringify(Object.fromEntries(entries)).length > maxBytes) {
      entries = entries.slice(Math.ceil(entries.length / 4));
    }
    return entries;
  }
  // 同步种子：旧 sessionStorage（dfyCacheV54）先入，页面一开就能命中不闪；
  // 长久缓存异步读回后合并（同键以长久缓存为准，它是跨天定版），再回写合并结果。
  try {
    const saved = JSON.parse(sessionStorage.getItem('dfyCacheV54') || '{}');
    Object.entries(saved).slice(-300).forEach(([k, v]) => cache.set(k, v));
  } catch (e) { /* ignore */ }
  let saveTimer = null;
  function persistCache() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      const entries = dfyTrimEntries(cache, DFY_TEXT_CACHE_MAX, DFY_TEXT_CACHE_BYTES);
      const obj = Object.fromEntries(entries);
      dfyDurableSet(DFY_TEXT_CACHE_KEY, obj);
      try { sessionStorage.setItem('dfyCacheV54', JSON.stringify(obj)); } catch (e) { /* ignore */ }
    }, 1000);
  }
  const dfyCacheReady = dfyDurableGet(DFY_TEXT_CACHE_KEY).then((saved) => {
    if (saved && typeof saved === 'object') {
      Object.entries(saved).forEach(([k, v]) => { if (typeof v === 'string') cache.set(k, v); });
      persistCache(); // 合并结果（含旧 session 迁移条目）回写长久缓存
    }
  }).catch(() => {});
  // 等长久缓存读回再决定翻不翻（最多等 1.5 秒，读不到也不卡死翻译）
  const dfyWaitCache = () => Promise.race([
    dfyCacheReady, new Promise((r) => setTimeout(r, 1500))]);
  // v5.6.8 个人纠正记忆：「原文说法=固定译法」存本机（chrome.storage.local，
  // 油猴 localStorage），注入大模型提示词优先于内置术语；免费链路占位保护
  // 固定译法。没有条目零影响。条目变化进缓存键哈希，旧锁定自动失效重译。
  let dfyUserGlossary = [];
  const dfyGlossaryHash = () => dfyUserGlossary.length
    ? ':ug' + strongHashOf(dfyUserGlossary.map((e) => e.from + '=' + e.to).join(';')) : '';
  function dfyParseGlossaryInput(raw) {
    const t = String(raw || '').trim();
    const i = t.search(/[=＝]/);
    if (i <= 0) return null;
    const from = t.slice(0, i).trim().slice(0, 80);
    const to = t.slice(i + 1).trim().slice(0, 80);
    return (from && to) ? { from, to } : null;
  }
  function dfySaveUserGlossary() {
    dfyDurableSet('dfyUserGlossaryV1', dfyUserGlossary);
  }
  dfyDurableGet('dfyUserGlossaryV1').then((saved) => {
    if (Array.isArray(saved)) {
      dfyUserGlossary = saved.filter((e) => e && e.from && e.to).slice(0, 100);
    }
  }).catch(() => {});
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.dfyUserGlossaryV1) {
          const v = changes.dfyUserGlossaryV1.newValue;
          dfyUserGlossary = Array.isArray(v)
            ? v.filter((e) => e && e.from && e.to).slice(0, 100) : [];
        }
      });
    }
  } catch (e) { /* ignore */ }
  const normalizeZh = (t) => (t || '').split('\n').map((l) => l.trim()).join('\n')
    .replace(/\n{2,}/g, '\n').trim(); // 折叠空行，保留段落换行，消除大间距
  let autoTranslate = true;
  try { autoTranslate = localStorage.getItem('dfyAutoTranslate') !== '0'; } catch (e) { /* ignore */ }
  const applyAutoClass = () => { if (document.body) document.body.classList.toggle('dfy-auto-off', !autoTranslate); };
  if (document.body) applyAutoClass(); else document.addEventListener('DOMContentLoaded', applyAutoClass);
  let translateMine = true;
  try { translateMine = localStorage.getItem('dfyTranslateMine') !== '0'; } catch (e) { /* ignore */ }
  const applyMineClass = () => { if (document.body) document.body.classList.toggle('dfy-mine-off', !translateMine); };
  if (document.body) applyMineClass(); else document.addEventListener('DOMContentLoaded', applyMineClass);
  // 发文语种（v4.5 下拉选择）：代码为 Google Translate tl 代码，选择存 localStorage
  const DFY_OUT_LANGS = [
    ['ru', '俄文'], ['en', '英文'], ['uz', '乌兹别克文'], ['kk', '哈萨克文'],
    ['ky', '吉尔吉斯文'], ['tg', '塔吉克文'], ['tr', '土耳其文'], ['az', '阿塞拜疆文'],
    ['ar', '阿拉伯文'], ['fa', '波斯文'], ['ur', '乌尔都文'], ['es', '西班牙文'],
    ['pt', '葡萄牙文'], ['fr', '法文'], ['de', '德文'], ['zh-CN', '中文'],
  ];
  const outLangName = (code) => (DFY_OUT_LANGS.find(([c]) => c === (code || outLang)) || ['', '俄文'])[1];
  let outLang = 'ru';
  try { outLang = localStorage.getItem('dfyOutLang') || 'ru'; } catch (e) { /* ignore */ }
  if (!DFY_OUT_LANGS.some(([c]) => c === outLang)) outLang = 'ru';

  const isChinese = (t) => ((t.match(/[\u4e00-\u9fff]/g) || []).length) / Math.max(t.length, 1) > 0.3;
  // 纯手机号/链接/邮箱/验证码/型号/金额/尺寸没有可译文字，直接跳过不显示译文；
  // 混合消息保留号码链接原样（翻译链路占位保护），只译文字部分。
  const hasTranslatableText = (t) => {
    const rest = String(t || '')
      .replace(/https?:\/\/[^\s]+|www\.[^\s]+/gi, ' ')
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, ' ')
      .replace(/\+?\d[\d\s()\-]{5,}\d/g, ' ')
      .replace(/\b[A-Z]{1,6}(?:[- ]\d{2,}|\d{2,})[A-Za-z0-9-]*\b/g, ' ')
      .replace(/\b(?:FOB|CIF|EXW|OEM)\b/gi, ' ')
      .replace(/\d+(?:[.,]\d+)?\s*(?:%|mm|cm|kg|USD|EUR|CNY|RMB|\$|€|₽)?/gi, ' ');
    return ((rest.match(/\p{L}/gu) || []).length >= 2);
  };
  const skipText = (t) => !hasTranslatableText(t);
  const guessLang = (t) => (/[\u0400-\u04ff]/.test(t) ? 'ru' : 'en');

  async function fetchText(url, timeoutMs) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs || 4000);
    let r;
    try { r = await fetch(url, { signal: ctl.signal }); }
    finally { clearTimeout(t); }
    if (!r.ok) throw new Error('http ' + r.status);
    return r.text();
  }
  // ---------- v5.3.0 自然商务翻译 ----------
  // 旧链路把中文商务简称逐字喂给 Google，结果常带中文语序。新链路先把原意
  // 展开成完整自然句，再翻译，最后用门业术语表和当地商务说法润色；数字、
  // 型号、尺寸、链接、电话等关键信息做校验，丢了就用占位保护重译一次。
  // Chrome 本机 Translator 语言包若已下载，会与 Google 并行出候选并按术语/
  // 关键信息/生硬表达评分择优；不自动下载语言包，不新增第三方服务或 Key。
  const DFY_PHRASE_TRANSLATIONS = {
    '您好！我是中国钢质入户门工厂的，我们生产防盗入户门，工厂直供。': {
      ru: 'Здравствуйте! Мы — завод стальных входных дверей в Китае, поставляем напрямую с производства.',
      en: 'Hello! We manufacture steel entrance doors in China and supply them directly from our factory.',
    },
    '我把我们的产品目录发给您，您先看看款式，有喜欢的告诉我型号。': {
      ru: 'Отправляю вам наш каталог. Посмотрите модели, а если что-то понравится — пришлите номер модели.',
      en: 'I’m sending you our catalog. Have a look at the models, and if you like any of them, just send me the model number.',
    },
    '请问您大概需要多少樘？是批发经销还是自己零售？': {
      ru: 'Подскажите, пожалуйста, сколько дверей вам нужно? Вы закупаете для продажи или для себя?',
      en: 'How many doors do you need, roughly? Are you buying for resale or for your own use?',
    },
    '价格按樘算，是工厂出厂价。您告诉我型号、尺寸和数量，我马上给您算准确价格。': {
      ru: 'Цена указана за одну дверь с завода. Пришлите модель, размер и количество — сразу рассчитаю точную цену.',
      en: 'The price is per door, ex-factory. Send me the model, size and quantity, and I’ll work out the exact price right away.',
    },
    '我们做批发和 OEM 定制，可以按您的要求改尺寸、颜色和锁具。': {
      ru: 'Работаем с оптовыми заказами и OEM: можем изменить размер, цвет и замок под ваши требования.',
      en: 'We handle wholesale and OEM orders, and can adjust the size, color and lock to your requirements.',
    },
    '尺寸可以定制，您把门洞的宽和高发给我，我确认能不能做。': {
      ru: 'Размер можно сделать под заказ. Пришлите ширину и высоту проёма — проверю, сможем ли изготовить.',
      en: 'Custom sizes are available. Send me the width and height of the opening, and I’ll check whether we can make it.',
    },
    '一般生产周期在确认订单后开始算，具体天数我确认数量后告诉您。': {
      ru: 'Срок производства отсчитывается после подтверждения заказа. Точное количество дней скажу, когда буду знать объём заказа.',
      en: 'Production time starts once the order is confirmed. I’ll confirm the exact number of days once I know the quantity.',
    },
    '第一次合作有优惠，可以先少量订一批试试，卖得好再加量。': {
      ru: 'На первый заказ сделаем скидку. Можно начать с небольшой партии, а если продажи пойдут хорошо — увеличить объём.',
      en: 'We can offer a discount on your first order. You can start with a small batch and increase the quantity if it sells well.',
    },
    '付款方式我们可以商量，一般是先付定金，生产好发货前付尾款。': {
      ru: 'По оплате можем договориться. Обычно сначала вносится депозит, а остаток оплачивается перед отгрузкой.',
      en: 'We can discuss the payment terms. Usually a deposit is paid first, and the balance before shipment.',
    },
    '我们可以帮您安排发货到您的城市，运费我帮您询价后告诉您。': {
      ru: 'Можем организовать доставку в ваш город. Стоимость перевозки уточню и сразу вам сообщу.',
      en: 'We can arrange delivery to your city. I’ll check the shipping cost and let you know.',
    },
    '我们的门配土耳其锁具，厚钢板，木纹饰面，质量可靠。': {
      ru: 'Наши двери комплектуются турецкими замками: толстая сталь, отделка под дерево, качество надёжное.',
      en: 'Our doors come with Turkish locks, thick steel and a wood-grain finish, so the quality is reliable.',
    },
    '您好，目录看过了吗？有看中的款式吗？我可以给您算个优惠价。': {
      ru: 'Здравствуйте! Удалось посмотреть каталог? Какая модель понравилась? Могу рассчитать для вас хорошую цену.',
      en: 'Hello! Have you had a chance to look through the catalog? Which model do you like? I can work out a good price for you.',
    },
    '您考虑得怎么样了？现在下单生产排期比较快，晚了可能要排队。': {
      ru: 'Что скажете? Если подтвердите заказ сейчас, производство начнётся быстрее; позже может образоваться очередь.',
      en: 'What do you think? If you confirm the order now, production can start sooner; later there may be a queue.',
    },
    '谢谢您的信任，有任何问题随时联系我。': {
      ru: 'Спасибо за доверие! Если появятся вопросы, пишите в любое время.',
      en: 'Thank you for your trust. Feel free to message me anytime if you have any questions.',
    },
  };

  function detectSourceLang(text, sl) {
    if (sl && sl !== 'auto') return sl;
    if (/[іїєґІЇЄҐ]/.test(text)) return 'uk';
    if (/[\u0400-\u04ff]/.test(text)) return 'ru';
    if (/[\u4e00-\u9fff]/.test(text)) return 'zh-CN';
    return 'en';
  }

  // 把商务简称/省略句展开成完整原意，避免翻译引擎按中文语序逐字硬译。
  // 只补足句法和行业语境，不新增价格、承诺或原文没有的条件。

  // v5.6.3 全16语种易混词典：只收真实常见的明确错拼（多为少字母、键盘无
  // 本语种字母、ة/ه 与 ي/ی 混写），正常词同形一律不收，防误改。
  // 按语言：en 英文 / uz 乌兹别克 / kk 哈萨克 / ky 吉尔吉斯 / tg 塔吉克 /
  // tr 土耳其 / az 阿塞拜疆 / ar 阿拉伯 / fa 波斯 / ur 乌尔都 / es 西班牙 /
  // pt 葡萄牙 / fr 法文 / de 德文 / uk 乌克兰（俄文在下面分支另有词表）。
  const DFY_TYPO_FIXES = [
    // en
    ['contaner', 'container'], ['contianer', 'container'], ['catelog', 'catalog'],
    ['cataloge', 'catalogue'], ['wholsale', 'wholesale'], ['wholeslae', 'wholesale'],
    ['delivry', 'delivery'], ['delvery', 'delivery'], ['shipement', 'shipment'],
    ['shiping', 'shipping'], ['quantaty', 'quantity'], ['quantitiy', 'quantity'],
    ['pricce', 'price'], ['discout', 'discount'], ['dicount', 'discount'],
    ['payement', 'payment'], ['deposite', 'deposit'], ['balence', 'balance'],
    ['waranty', 'warranty'], ['thikness', 'thickness'], ['recieve', 'receive'],
    ['adress', 'address'], ['mesage', 'message'], ['weigth', 'weight'],
    ['hieght', 'height'], ['widht', 'width'], ['factry', 'factory'],
    ['prodution', 'production'], ['avilable', 'available'], ['intrested', 'interested'],
    // uz（eshik 门 / narx 价格 / chegirma 折扣 / ulgurji 批发 / buyurtma 订单）
    ['narh', 'narx'], ['chegirna', 'chegirma'], ['ulgurju', 'ulgurji'],
    ['buyurtna', 'buyurtma'], ['tolov', "to'lov"], ['konteynr', 'konteyner'],
    // kk（俄键盘打哈萨克语：есік 门 / баға 价格 / жеңілдік 折扣 / төлем 付款）
    ['есик', 'есік'], ['бага', 'баға'], ['жеткизу', 'жеткізу'],
    ['женилдик', 'жеңілдік'], ['котерме', 'көтерме'], ['толем', 'төлем'],
    ['койма', 'қойма'], ['кулып', 'құлып'], ['тутка', 'тұтқа'],
    // ky（эшик 门 / баа 价格 / арзандатуу 折扣 / төлөм 付款）
    ['жеткируу', 'жеткирүү'], ['арзандату', 'арзандатуу'],
    ['дун', 'дүң'], ['толом', 'төлөм'],
    // tg（дар 门 / нарх 价格 / тахфиф 折扣 / қулф 锁）
    ['расондан', 'расонидан'], ['кулф', 'қулф'],
    // tr（无土耳其键盘：kapı 门 / fiyat 价格 / sipariş 订单 / ödeme 付款）
    ['kapi', 'kapı'], ['siparis', 'sipariş'], ['odeme', 'ödeme'],
    ['yuk', 'yük'], ['mentese', 'menteşe'], ['celik', 'çelik'],
    ['kalinlik', 'kalınlık'], ['konteynir', 'konteyner'],
    ['gonderim', 'gönderim'], ['agirlik', 'ağırlık'], ['olcu', 'ölçü'],
    // az（qapı 门 / qiymət 价格 / çatdırılma 配送 / ödəniş 付款）
    ['qapi', 'qapı'], ['qiymet', 'qiymət'], ['catdirilma', 'çatdırılma'],
    ['sifaris', 'sifariş'], ['odenis', 'ödəniş'],
    // ar（باب 门 / سعر 价格 / كتالوج 目录 / شحنة 货物，ة 写成 ه 是常见错）
    ['كتالوك', 'كتالوج'], ['شحنه', 'شحنة'], ['حاويه', 'حاوية'],
    ['مفصله', 'مفصلة'], ['سماكه', 'سماكة'],
    // fa（در 门 / قیمت 价格 / دستگیره 把手，阿拉伯 ي/ك 混写）
    ['قيمت', 'قیمت'], ['دستگيره', 'دستگیره'], ['كاتالوگ', 'کاتالوگ'],
    // ur（دروازہ 门 / قیمت 价格 / کیٹلاگ 目录 / ادائیگی 付款）
    ['کیٹالاگ', 'کیٹلاگ'], ['ادایگی', 'ادائیگی'], ['موٹای', 'موٹائی'],
    // es（puerta 门 / precio 价格 / catálogo 目录 / almacén 仓库）
    ['catalogo', 'catálogo'], ['almacen', 'almacén'], ['contendor', 'contenedor'],
    ['desuento', 'descuento'], ['presio', 'precio'],
    // pt（porta 门 / preço 价格 / armazém 仓库 / maçaneta 把手）
    ['preco', 'preço'], ['armazem', 'armazém'], ['conteiner', 'contêiner'],
    ['macaneta', 'maçaneta'], ['dobradica', 'dobradiça'], ['aco', 'aço'],
    // fr（porte 门 / prix 价格 / livraison 配送 / entrepôt 仓库）
    ['livrason', 'livraison'], ['entrepot', 'entrepôt'], ['poignee', 'poignée'],
    ['charniere', 'charnière'], ['epaisseur', 'épaisseur'],
    ['paiemment', 'paiement'], ['comande', 'commande'],
    // de（Tür 门 / Preis 价格 / Lieferung 配送 / Bestellung 订单）
    ['lieferrung', 'Lieferung'], ['kattalog', 'Katalog'],
    ['grosshandel', 'Großhandel'], ['bestellug', 'Bestellung'], ['zahlug', 'Zahlung'],
    // uk（двері 门 / ціна 价格 / замовлення 订单）
    ['замовленя', 'замовлення'], ['цина', 'ціна'],
  ];
  const DFY_TYPO_FIXES_ZH = [['集装相', '集装箱']];
  function dfyApplyTypoFixes(t, pairs) {
    for (const [wrong, right] of pairs) {
      if (/[\u4e00-\u9fff]/.test(wrong)) { t = t.split(wrong).join(right); continue; } // 中文无词边界
      const esc = wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      t = t.replace(new RegExp('(?<![\\p{L}\\p{M}])' + esc + '(?![\\p{L}\\p{M}])', 'giu'),
        (m) => (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()
          ? right[0].toUpperCase() + right.slice(1) : right));
    }
    return t;
  }
  function prepareSource(text, sl, tl) {
    let t = String(text || '').replace(/\r\n?/g, '\n').trim();
    const src = detectSourceLang(t, sl);
    // 全语种易混词先纠（来信语种识别只分俄/乌/中/英，其余按词形命中，
    // 错拼词形各语种互不重叠，正常词不误改）
    t = dfyApplyTypoFixes(t, (src === 'zh-CN' || src === 'zh') ? DFY_TYPO_FIXES_ZH : DFY_TYPO_FIXES);
    if (src === 'zh-CN' || src === 'zh') {
      const rules = [
        [/这个价格确实做不了|这个价格做不了|这价格做不了|价格做不了/g, '按这个价格我们确实做不了'],
        [/量大一点|数量大一点/g, '如果订单数量再大一些'],
        [/再跟工厂申请一下|再向工厂申请一下/g, '再向工厂争取一个更好的价格'],
        [/量大可谈|量大价优|量大优惠/g, '如果订单数量大，价格还可以商量'],
        [/跟工厂申请一下|向工厂申请一下/g, '向工厂争取一下'],
        [/您把(.+?)发我/g, '请把$1发给我'],
        [/我按(.+?)给您算/g, '我先按$1为您计算'],
        [/目录发您了/g, '我已经把目录发给您了'],
        [/看中哪一款把型号/g, '看中哪一款，就把型号'],
        [/我直接报准确价格/g, '我马上给您报准确价格'],
        [/每樘(?![门扇])/g, '每樘门'],
        [/钢板(\d)/g, '钢板厚度$1'],
        [/，木纹装饰面，/g, '，表面是木纹装饰面，'],
        [/，土耳其门锁，/g, '，配土耳其门锁，'],
        [/门洞宽高/g, '门洞的宽度和高度'],
        [/门洞尺寸/g, '门洞的宽度和高度'],
        [/把型号发我|型号发我/g, '把型号发给我'],
        [/看中哪款/g, '看中哪一款'],
        [/报准确价/g, '报准确价格'],
        [/先付(\d+(?:\.\d+)?%)定金/g, '先支付$1定金'],
        [/生产大概(\d+)天/g, '生产时间大约需要$1天'],
        [/尾款发货前付清|尾款发货前付/g, '剩余尾款在发货前付清'],
        [/发货前付尾款/g, '在发货前付清剩余尾款'],
        [/运费要您承担|运费您承担/g, '运费由您承担'],
        [/样品费后面可抵扣|样品费可抵扣/g, '样品费用在之后正式下单时可以抵扣'],
        [/后面下单可以抵扣/g, '之后正式下单时可以抵扣'],
        [/运费另算/g, '运费需要另外计算'],
        [/不含运费/g, '价格不包含运费'],
        [/含运费/g, '价格包含运费'],
        [/出厂价/g, '工厂出厂价格'],
        [/土耳其锁具/g, '土耳其门锁'],
        [/木饰面/g, '木纹装饰面'],
        
        [/门框/g, '门框'],
        [/铰链/g, '门铰链'],
        [/交期/g, '交货时间'],
        [/生产排期/g, '生产排队时间'],
        [/批发经销还是自己零售/g, '是批发经销，还是自己零售'],
        [/(\d+(?:\.\d+)?)\s*樘(?![门扇])/g, '$1樘门'],
        [/多少樘(?![门扇])/g, '多少樘门'],
        [/我先按(\d+(?:\.\d+)?×\d+(?:\.\d+)?)为您计算，(\d+樘门)的工厂出厂价格/g, '我先按尺寸$1、数量$2，为您计算工厂出厂价格'],
        [/这款价格包含运费到(.+?)(?=，|。|$)/g, '这款价格包含运费，送到$1'],
      ];
      for (const [re, rep] of rules) t = t.replace(re, rep);
      // 无句末标点的完整意思补句号，引擎更容易按完整句重组语序；列表/短标题不动
      if (t.length >= 8 && !/[。！？.!?：:；;\n]$/.test(t) && !/^[-•\d]/.test(t)) t += '。';
    } else if (src === 'ru' || src === 'uk') {
      // v5.6.1 先纠错再翻：客户打字拼写错误按物流/门业语境修正，
      // 如 тонаж（тоннаж 吨位拼错）不能被引擎认成 тон（语气）。
      // 只修明确的错拼，不动正常词（тона=吨的复数、тон=语气/色调都不碰）。
      const fixWord = (wrong, right) => {
        t = t.replace(new RegExp('(?<![\\p{L}])' + wrong + '(?![\\p{L}])', 'giu'),
          (m) => (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()
            ? right[0].toUpperCase() + right.slice(1) : right));
      };
      fixWord('тонаж', 'тоннаж'); fixWord('тонажа', 'тоннажа');
      fixWord('тонажу', 'тоннажу'); fixWord('тонажем', 'тоннажем');
      fixWord('кантейнер', 'контейнер'); fixWord('контенер', 'контейнер');
      fixWord('контеинер', 'контейнер');
      fixWord('доствка', 'доставка');
      fixWord('отгруска', 'отгрузка'); fixWord('загруска', 'загрузка');
      fixWord('католог', 'каталог'); fixWord('католога', 'каталога');
      fixWord('скитка', 'скидка'); fixWord('скитку', 'скидку'); fixWord('скитки', 'скидки');
      fixWord('замог', 'замок'); fixWord('толшина', 'толщина');
      fixWord('расмер', 'размер'); fixWord('каличество', 'количество');
      fixWord('сколька', 'сколько'); fixWord('аплата', 'оплата');
      fixWord('поместица', 'поместится');
      t = t
        .replace(/Сколько будет до\s+([^?？]+?)\s+с доставкой/gi, 'Сколько будет стоить с доставкой до $1')
        .replace(/Что можете сделать по цене/gi, 'Можете предложить цену получше')
        .replace(/Получается дорого/gi, 'Это дороговато')
        .replace(/(?<!дверной\s)(?<!дверного\s)(?<!дверным\s)замок/gi, 'дверной замок')
        .replace(/(?<!дверного\s)замка/gi, 'дверного замка')
        .replace(/(?<![\p{L}])шт\.?(?=\s|$|[,.!?])/giu, 'дверей')
        .replace(/(?<![\p{L}])спс(?![\p{L}])/giu, 'спасибо')
        .replace(/(?<![\p{L}])пож\.?(?![\p{L}])/giu, 'пожалуйста')
        .replace(/(?<![\p{L}])инфо(?![\p{L}])/giu, 'информация')
        .replace(/(?<![\p{L}])спс(?![\p{L}])/giu, 'спасибо').replace(/(?<![\p{L}])щас(?![\p{L}])/giu, 'сейчас')
        .replace(/(?<![\p{L}])скока(?![\p{L}])/giu, 'сколько').replace(/(?<![\p{L}])тока(?![\p{L}])/giu, 'только')
        .replace(/(?<![\p{L}])нада(?![\p{L}])/giu, 'надо').replace(/(?<![\p{L}])норм(?![\p{L}])/giu, 'нормально')
        .replace(/(?<![\p{L}])че(?![\p{L}])/giu, 'что').replace(/(?<![\p{L}])тож(?![\p{L}])/giu, 'тоже');
    } else if (src === 'en') {
      t = t
        .replace(/(\d+(?:\.\d+)?)\s+by\s+(\d+(?:\.\d+)?)/gi, '$1×$2')
        .replace(/\bMOQ\b/g, 'minimum order quantity')
        .replace(/\blead time\b/gi, 'production time')
        .replace(/\bcan you (?:do|make) (\d+(?:\.\d+)?×\d+(?:\.\d+)?)/gi, 'can you make it in size $1')
        .replace(/\bquote (FOB|CIF|EXW)\b/gi, 'quote your $1 price')
        .replace(/\bpcs\.?\b/gi, 'pieces')
        .replace(/\bpls\b|\bplz\b/gi, 'please').replace(/\bthx\b|\btks\b/gi, 'thanks')
        .replace(/\basap\b/gi, 'as soon as possible')
        .replace(/\bqty\b/gi, 'quantity').replace(/\bcod\b/gi, 'cash on delivery');
    }
    return t;
  }

  const DFY_CRITICAL_RE = /(https?:\/\/[^\s]+|www\.[^\s]+|[\w.+-]+@[\w-]+\.[\w.-]+|\+?\d[\d\s()\-]{7,}\d|\b[A-Z]{1,6}(?:[- ]\d{2,}|\d{2,})[A-Za-z0-9-]*\b|\d+(?:[.,]\d+)?\s*[×xX*]\s*\d+(?:[.,]\d+)?(?:\s*[×xX*]\s*\d+(?:[.,]\d+)?)?|\d+(?:[.,]\d+)?\s*(?:%|mm|cm|kg|USD|EUR|CNY|RMB|\$|€|₽)?)/g;
  function criticalTokens(text) {
    return (String(text || '').match(DFY_CRITICAL_RE) || [])
      .map((x) => x.trim()).filter(Boolean);
  }
  const normCritical = (s) => String(s || '').toLowerCase()
    .replace(/,/g, '.').replace(/[×x*]/g, 'x').replace(/[\s()\-]/g, '');
  function preservesCritical(source, out) {
    const hay = normCritical(out);
    const counts = new Map();
    for (const tok of criticalTokens(source)) {
      const n = normCritical(tok);
      if (!n) continue;
      counts.set(n, (counts.get(n) || 0) + 1);
    }
    for (const [tok, need] of counts) {
      let found = 0; let at = 0;
      while (true) {
        const i = hay.indexOf(tok, at);
        if (i < 0) break;
        found++; at = i + tok.length;
      }
      if (found < need) return false;
    }
    return true;
  }
  // v5.6.8 数字/单位/货币/日期二次核对：原文与译文数字集合（归一千分位/
  // 小数逗号）+货币符号+单位必须一致，多一个少一个都算不一致。
  function dfyNumberTokens(text) {
    const t = String(text || '')
      .replace(/(\d)[\s\u00a0](\d{3}\b)/g, '$1$2')
      .replace(/(\d),(\d)/g, '$1.$2');
    return (t.match(/\d+(?:\.\d+)?/g) || [])
      .map((n) => String(parseFloat(n))).sort();
  }
  function dfyNumbersOk(source, out) {
    const a = dfyNumberTokens(source); const b = dfyNumberTokens(out);
    if (a.length !== b.length || a.some((n, i) => n !== b[i])) return false;
    const marks = (t) => {
      const s2 = String(t || '');
      const found = [];
      for (const [re, tag] of [[/\$|USD|доллар|美元/gi, '$'], [/€|EUR|евро|欧元/gi, '€'],
        [/₽|RUB|рубл|卢布/gi, '₽'], [/₸|KZT|тенге|坚戈/gi, '₸'],
        [/\bmm\b|мм|毫米/gi, 'mm'], [/\bcm\b|см|厘米/gi, 'cm'],
        [/\bkg\b|кг|公斤|千克/gi, 'kg'], [/%|процент|百分/gi, '%']]) {
        const m = s2.match(re); if (m) found.push(tag + 'x' + m.length);
      }
      return found.sort().join(',');
    };
    return marks(source) === marks(out);
  }
  function protectCritical(text, all) {
    const saved = [];
    const re = all ? DFY_CRITICAL_RE
      : /(https?:\/\/[^\s]+|www\.[^\s]+|[\w.+-]+@[\w-]+\.[\w.-]+|\+?\d[\d\s()\-]{7,}\d)/g;
    const protectedText = String(text).replace(re, (m) => {
      saved.push(m);
      return '[[DFY' + saved.length + ']]';
    });
    return { text: protectedText, saved };
  }
  function restoreCritical(text, saved) {
    let out = String(text || '');
    saved.forEach((value, i) => {
      const re = new RegExp('\\[\\[\\s*DFY\\s*' + (i + 1) + '\\s*\\]\\]', 'gi');
      out = out.replace(re, value);
    });
    return out;
  }

  // 译后润色：修机器直译最常见的生硬说法，统一门业术语。
  function polishTranslation(out, source, sl, tl) {
    let t = normalizeZh(String(out || ''))
      .replace(/\[\[\s*DFY\s*\d+\s*\]\]/gi, '')
      .replace(/\s+([,.!?;:%)])/g, '$1')
      .replace(/([(])\s+/g, '$1');
    const src = detectSourceLang(source, sl);
    if (tl === 'ru') {
      t = t
        .replace(/франко-заводскую цену/gi, 'цену с завода')
        .replace(/франко-заводская цена/gi, 'цена с завода')
        .replace(/заводскую цену/gi, 'цену с завода')
        .replace(/заводская цена/gi, 'цена с завода')
        .replace(/я могу снова подать заявку на завод/gi, 'я могу ещё раз согласовать цену с заводом')
        .replace(/подать заявку на завод/gi, 'согласовать с заводом')
        .replace(/если количество больше/gi, 'если объём заказа будет больше')
        .replace(/сначала (?:оплатите|заплатите)\s+(\d+(?:[.,]\d+)?%)\s+депозита/gi, (m, n) => (m[0] === 'С' ? 'Сначала' : 'сначала') + ' внесите депозит ' + n)
        .replace(/изготовление занимает около/gi, (m) => (m[0] === 'И' ? 'Производство' : 'производство') + ' займёт около')
        .replace(/срок изготовления примерно/gi, (m) => (m[0] === 'С' ? 'Срок' : 'срок') + ' производства — примерно')
        .replace(/оставшуюся сумму перед (?:доставкой|отправкой)/gi, 'остаток перед отгрузкой')
        .replace(/срок изготовления/gi, 'срок производства')
        .replace(/(\d+)\s+шт\./gi, (m, n) => (/樘/.test(source) ? n + ' дверей' : m))
        .replace(/за шт\./gi, (m) => (/樘/.test(source) ? 'за дверь' : m))
        .replace(/(\d+)\s+штук за дверь/gi, '$1 дверей')
        .replace(/(\d+)\$/g, '$1 $')
        .replace(/(\d+)\s+единиц\b/gi, '$1 дверей')
        .replace(/какой из них вам нравится/gi, 'какая модель вам понравилась')
        .replace(/просто пришлите мне номер модели/gi, 'пришлите мне её номер')
        .replace(/дверной проем/gi, 'дверной проём')
        .replace(/позвольте мне сначала рассчитать/gi, 'сначала рассчитаю')
        .replace(/мы действительно не можем сделать это по такой цене/gi, 'по такой цене мы действительно не сможем сделать');
    } else if (tl === 'en') {
      t = t
        .replace(/the (?:sample )?freight will be borne by you/gi, 'the shipping cost is on you')
        .replace(/will be borne by you/gi, 'is on you')
        .replace(/when you place an official order later/gi, 'when you place the actual order later')
        .replace(/, which can be deducted when/gi, '; we can deduct it when')
        .replace(/this cost can be deducted/gi, 'we can deduct this cost')
        .replace(/factory price/gi, 'ex-factory price')
        .replace(/send me the width and height of door opening/gi, 'send me the width and height of the door opening')
        .replace(/samples can be made/gi, 'we can make a sample');
      if (t) t = t[0].toUpperCase() + t.slice(1);
    } else if (tl === 'zh-CN' || tl === 'zh') {
      if (/замок|замка/i.test(source)) {
        t = t.replace(/城堡/g, '门锁').replace(/土耳其风格/g, '土耳其锁');
      }
      // тонаж 是 тоннаж（吨位）拼错，译文里出现语气就是认错词，兜底改回吨位
      if (/тонаж|тоннаж/i.test(source)) {
        t = t.replace(/语气不允许这样做/g, '吨位不允许这样装')
          .replace(/语气不允许/g, '吨位不允许')
          .replace(/语气/g, '吨位');
      }
      t = t
        .replace(/事实证明它很贵/g, '价格确实偏高')
        .replace(/事实证明很贵/g, '价格确实偏高')
        .replace(/竞争对手更便宜/g, '别人家更便宜')
        .replace(/这个价格你能做什么/g, '价格方面能优惠多少')
        .replace(/你能提供更好的价格吗/g, '价格能再优惠一点吗')
        .replace(/只是为了门锁是土耳其的/g, '门锁要是土耳其的')
        .replace(/上海离岸价格/g, '上海 FOB 价')
        .replace(/离岸价格/g, 'FOB 价')
        .replace(/(\d+(?:\.\d+)?)\s*毫米钢(?!板)/g, '$1mm 钢板')
        .replace(/^您需要一扇/g, '需要一樘')
        .replace(/一扇门/g, '一樘门')
        .replace(/(\d+)\s*(?:块|件)(?=[，。,.]|$)/g, (m, n) =>
          (/двер|шт|door|piece/i.test(source) ? n + '樘' : m))
        .replace(/\s+([，。！？；：])/g, '$1');
      const ship = source.match(/Сколько будет (?:стоить )?с доставкой до\s+([^?？]+)/i) ||
        source.match(/Сколько будет до\s+([^?？]+?)\s+с доставкой/i);
      if (ship && /需要多长时间|多久/.test(t)) {
        t = t.replace(/送货到(.+?)需要多长时间/, '到$1含运费一共多少钱');
      }
    }
    if (tl === 'ru' || tl === 'en') {
      t = t.replace(/(^|[.!?]\s+)([a-zа-яё])/g,
        (m, pre, ch) => pre + ch.toUpperCase());
    }
    return t.trim();
  }

  const DFY_GLOSSARY = [
    [/入户门|防盗门/, { ru: /входн\w*\s+двер/i, en: /entrance door|security door/i }],
    [/门框/, { ru: /дверн\w*\s+коробк|коробк\w*\s+двер/i, en: /door frame/i }],
    [/门扇/, { ru: /дверн\w*\s+полотн|полотн\w*\s+двер/i, en: /door leaf|door slab/i }],
    [/锁具|门锁/, { ru: /замок|замками/i, en: /\block\b/i }],
    [/把手/, { ru: /ручк/i, en: /\bhandle\b/i }],
    [/铰链/, { ru: /петл/i, en: /hinge/i }],
    [/钢板/, { ru: /стал/i, en: /steel/i }],
    [/木纹|木饰面/, { ru: /под дерево|древесин/i, en: /wood/i }],
    [/出厂价/, { ru: /с завода/i, en: /ex-factory/i }],
    [/批发/, { ru: /опт/i, en: /wholesale/i }],
    [/定金/, { ru: /депозит|предоплат/i, en: /deposit/i }],
    [/尾款/, { ru: /остаток/i, en: /balance/i }],
    [/运费/, { ru: /доставк|перевозк/i, en: /shipping|freight|delivery/i }],
    [/样品/, { ru: /образец|образца/i, en: /sample/i }],
    [/замок/i, { 'zh-CN': /锁/ }],
    [/тоннаж|тонаж/i, { 'zh-CN': /吨位|载重|吨/ }],
    [/грузовик/i, { 'zh-CN': /卡车|货车|车/ }],
    [/груз(?!овик)/i, { 'zh-CN': /货/ }],
    [/поместится|поместица/i, { 'zh-CN': /装得下|装下|放得下|装/ }],
    [/общий вес/i, { 'zh-CN': /总重|总重量|重量/ }],
    [/контейнер|кантейнер/i, { 'zh-CN': /集装箱|柜/ }],
    [/двер/i, { 'zh-CN': /门/ }],
    [/цена|стоит/i, { 'zh-CN': /价|多少钱/ }],
    [/доставк/i, { 'zh-CN': /运费|送货|配送|到/ }],
    [/\block\b/i, { 'zh-CN': /锁/ }],
    [/steel/i, { 'zh-CN': /钢/ }],
    [/FOB/i, { 'zh-CN': /FOB/ }],
  ];
  const DFY_AKWARD = [
    /франко-завод/i, /подать заявку на завод/i, /позвольте мне/i,
    /will be borne by you/i, /official order/i,
    /事实证明它很贵/, /这个价格你能做什么/, /城堡/, /离岸价格/, /语气不允许/,
  ];
  function scoreTranslation(out, source, sl, tl) {
    if (!out) return -999;
    let score = 100;
    if (!preservesCritical(source, out)) score -= 80;
    for (const re of DFY_AKWARD) if (re.test(out)) score -= 18;
    for (const [srcRe, targets] of DFY_GLOSSARY) {
      const targetRe = targets[tl];
      if (targetRe && srcRe.test(source)) score += targetRe.test(out) ? 6 : -8;
    }
    if (tl !== 'zh-CN' && tl !== 'zh' && /[\u4e00-\u9fff]/.test(out)) score -= 35;
    if ((tl === 'zh-CN' || tl === 'zh' || tl === 'en') && /[\u0400-\u04ff]/.test(out)) score -= 35;
    if (/[?？]/.test(source) !== /[?？]/.test(out)) score -= 5;
    const ratio = out.length / Math.max(source.length, 1);
    const src = detectSourceLang(source, sl);
    const [lo, hi] = (src === 'zh-CN' || src === 'zh') && tl !== 'zh-CN' && tl !== 'zh'
      ? [0.7, 4.2] : (tl === 'zh-CN' || tl === 'zh') ? [0.18, 1.4] : [0.45, 2.2];
    if (ratio < lo || ratio > hi) score -= 15;
    return score;
  }

  async function viaGoogle(text, sl, tl) {
    const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sl +
      '&tl=' + tl + '&dt=t&q=' + encodeURIComponent(text);
    let raw;
    try { raw = await fetchText(url, 3000); }
    catch (e) {
      if (!/http (429|5\d\d)/.test(String(e && e.message))) throw e;
      await new Promise((resolve) => setTimeout(resolve, 800)); // 限流退避后只重试一次
      raw = await fetchText(url, 3000);
    }
    const data = JSON.parse(raw);
    const out = data[0].map((s) => s[0]).join('').trim();
    if (!out) throw new Error('empty');
    return out;
  }
  function chunkText(text) {
    const parts = []; let cur = '';
    for (const seg of text.split(/(?<=[.!?。！？\n])\s*/)) {
      if ((cur + seg).length > 180 && cur) { parts.push(cur); cur = seg; }
      else cur += (cur ? ' ' : '') + seg;
      while (cur.length > 180) { parts.push(cur.slice(0, 180)); cur = cur.slice(180); }
    }
    if (cur) parts.push(cur);
    return parts;
  }
  async function viaBackup(text, sl, tl) {
    const src = (sl === 'auto' ? guessLang(text) : sl).replace('zh-CN', 'zh');
    tl = String(tl).replace('zh-CN', 'zh');
    const outs = [];
    for (const part of chunkText(text)) {
      const url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(part) +
        '&langpair=' + src + '%7C' + tl;
      const data = JSON.parse(await fetchText(url, 4000));
      const t = ((data.responseData || {}).translatedText || '').trim();
      if (!t || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(t)) throw new Error('backup bad');
      outs.push(t);
    }
    return outs.join(' ');
  }

  // Chrome 本机翻译：只用已下载的语言包，不擅自触发大模型/语言包下载。
  const DFY_LOCAL_LANGS = new Set(['ar', 'de', 'en', 'es', 'fr', 'pt', 'ru', 'tr', 'uk', 'zh']);
  const localTranslatorCache = new Map();
  async function viaChromeTranslator(text, sl, tl) {
    try {
      const TranslatorApi = (typeof Translator !== 'undefined') ? Translator : null;
      if (!TranslatorApi || !TranslatorApi.availability || !TranslatorApi.create) return null;
      const src = detectSourceLang(text, sl).replace('zh-CN', 'zh');
      const dst = String(tl).replace('zh-CN', 'zh');
      if (src === dst || !DFY_LOCAL_LANGS.has(src) || !DFY_LOCAL_LANGS.has(dst)) return null;
      const pair = src + '>' + dst;
      let entry = localTranslatorCache.get(pair);
      if (!entry || Date.now() - entry.at > 10 * 60 * 1000) {
        entry = {
          at: Date.now(),
          promise: (async () => {
            const options = { sourceLanguage: src, targetLanguage: dst };
            if (await TranslatorApi.availability(options) !== 'available') return null;
            return TranslatorApi.create(options);
          })().catch(() => null),
        };
        localTranslatorCache.set(pair, entry);
      }
      const translator = await Promise.race([
        entry.promise,
        new Promise((resolve) => setTimeout(() => resolve(null), 600)),
      ]);
      if (!translator || !translator.translate) return null;
      const out = await Promise.race([
        translator.translate(text),
        new Promise((resolve) => setTimeout(() => resolve(null), 1800)),
      ]);
      return out ? String(out).trim() : null;
    } catch (e) {
      return null;
    }
  }

  // ---------- v5.5.0 可选大模型翻译（Groq + Gemini 双免费轮换） ----------
  // Key 由用户本人在设置里粘贴，只存 chrome.storage.local；content 只记
  // 「有没有填」，真正的 Key 由后台 service worker 读取并直连官方 API，
  // 不进页面、不进分发包。轮换/冷却/错 Key 标记都在后台；没填/都失败
  // 一律回退免费链路。任一家填了就开启大模型，两家都填自动轮换。
  let dfyGroqEnabled = false;
  let dfyGeminiEnabled = false;
  // v5.5.1：只记尾4位给设置面板显示「已保存 ✓（尾号xxxx）」，绝不回显完整 Key
  const dfyKeyTails = { groq: '', gemini: '' };
  function dfyKeyTailOf(v) { const t = String(v || '').trim(); return t ? t.slice(-4) : ''; }
  function dfySavedKeyLabel(tail) { return '已保存 ✓（尾号 ' + (tail || '****') + '）'; }
  function dfyKeySummaryText(groqSaved, geminiSaved) {
    const n = (groqSaved ? 1 : 0) + (geminiSaved ? 1 : 0);
    return '已保存 ' + n + '/2 个 Key：Groq ' + (groqSaved ? '✓' : '未填') +
      '，Gemini ' + (geminiSaved ? '✓' : '未填') + '。';
  }
  let dfyLlmEnabled = false;
  let dfyLlmLoaded = false;
  function dfyRefreshTranslations() {
    if (typeof dfyKickUpgrades === 'function') dfyKickUpgrades();
    // v5.6.6：同一句永远一个译法——Key 刚填上/换掉也不清旧译文重译，
    // 已译定的句子措辞不变；新句子自然走大模型。只补扫未译消息。
    if (typeof scan === 'function') scan();
  }
  function dfySetLlmEnabled(provider, on, refresh) {
    if (provider === 'groq') dfyGroqEnabled = !!on;
    if (provider === 'gemini') dfyGeminiEnabled = !!on;
    const next = dfyGroqEnabled || dfyGeminiEnabled;
    const changed = dfyLlmLoaded && dfyLlmEnabled !== next;
    dfyLlmEnabled = next;
    dfyLlmLoaded = true;
    if (refresh && changed && dfyLlmEnabled) dfyRefreshTranslations();
  }
  // 兼容旧命名（测试/旧调用）：等价于设置 Groq 一家
  function dfySetGroqEnabled(on, refresh) { dfySetLlmEnabled('groq', on, refresh); }
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['dfyGroqKeyV1', 'dfyGeminiKeyV1'], (r) => {
        dfyKeyTails.groq = dfyKeyTailOf(r && r.dfyGroqKeyV1);
        dfyKeyTails.gemini = dfyKeyTailOf(r && r.dfyGeminiKeyV1);
        dfySetLlmEnabled('groq', !!dfyKeyTails.groq, false);
        dfySetLlmEnabled('gemini', !!dfyKeyTails.gemini, false);
        // v5.6.6：已译定句子不因 Key 读到而换措辞，未译的补扫走大模型
        if (dfyLlmEnabled) dfyRefreshTranslations();
      });
      if (chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area !== 'local') return;
          if (changes.dfyGroqKeyV1) {
            dfyKeyTails.groq = dfyKeyTailOf(changes.dfyGroqKeyV1.newValue);
            dfySetLlmEnabled('groq', !!dfyKeyTails.groq, true);
          }
          if (changes.dfyGeminiKeyV1) {
            dfyKeyTails.gemini = dfyKeyTailOf(changes.dfyGeminiKeyV1.newValue);
            dfySetLlmEnabled('gemini', !!dfyKeyTails.gemini, true);
          }
        });
      }
    }
  } catch (e) { /* 油猴版没有 chrome.storage，大模型翻译不可用，走免费链路 */ }

  // 并发上限 2 + 每分钟最多 8 次启动（贴 Groq 免费约 10 次/分钟，Gemini 同受此限
  // 避免一口气打爆免费额度）：超额不排队等，直接回退免费链路，不拖慢、不空白。
  let dfyLlmInFlight = 0;
  const dfyLlmWaiters = [];
  const dfyLlmStarts = [];
  function dfyLlmAcquire() {
    const now = Date.now();
    while (dfyLlmStarts.length && now - dfyLlmStarts[0] > 60000) dfyLlmStarts.shift();
    if (dfyLlmStarts.length >= 8) return Promise.resolve(false);
    if (dfyLlmInFlight < 2) {
      dfyLlmInFlight++; dfyLlmStarts.push(now);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const waiter = { resolve, done: false };
      waiter.timer = setTimeout(() => {
        if (waiter.done) return;
        waiter.done = true;
        const i = dfyLlmWaiters.indexOf(waiter);
        if (i >= 0) dfyLlmWaiters.splice(i, 1);
        resolve(false); // 等太久就走免费链路
      }, 1200);
      dfyLlmWaiters.push(waiter);
    });
  }
  function dfyLlmRelease() {
    dfyLlmInFlight = Math.max(0, dfyLlmInFlight - 1);
    while (dfyLlmWaiters.length && dfyLlmInFlight < 2) {
      const waiter = dfyLlmWaiters.shift();
      if (waiter.done) continue;
      waiter.done = true;
      clearTimeout(waiter.timer);
      const now = Date.now();
      while (dfyLlmStarts.length && now - dfyLlmStarts[0] > 60000) dfyLlmStarts.shift();
      if (dfyLlmStarts.length >= 8) { waiter.resolve(false); continue; }
      dfyLlmInFlight++; dfyLlmStarts.push(now);
      waiter.resolve(true);
    }
  }
  // v5.6.7 难句判定：长句/多句/带数字价格型号/全大写乱码/语音听不清。
  // 难句走更长思考+两遍纠语法+回译校验；简单句快译不变。
  function dfyIsHardSentence(text, opts) {
    const t = String(text || '');
    if (opts && opts.uncertain) return true;
    if (t.length >= 100) return true;
    const crit = criticalTokens(t).length;
    if (crit >= 2) return true;
    if (crit >= 1 && t.length >= 40) return true;
    if ((t.match(/[.!?。！？]/g) || []).length >= 3) return true;
    const letters = t.replace(/[^\p{L}]/gu, '');
    if (letters.length >= 12 &&
        (letters.replace(/[^\p{Lu}]/gu, '').length / letters.length) > 0.6) return true;
    if (/(.)\1{4,}/.test(t)) return true; // 连打乱码
    return false;
  }
  async function viaLlm(text, sl, tl, voice, extra) {
    if (!dfyLlmEnabled) return null;
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return null;
    if (!await dfyLlmAcquire()) return null;
    try {
      // 后台总预算约 4.6 秒（难句 7 秒），这里兜底略宽
      const hard = !!(extra && extra.hard);
      const r = await Promise.race([
        chrome.runtime.sendMessage({
          type: 'dfy-llm-translate', text, sl, tl, voice: !!voice,
          // 上下文只发给已配置的大模型服务；免费链路永不带（防泄露扩散）
          context: (extra && extra.context) || [],
          hard, retry: !!(extra && extra.retry),
        }),
        new Promise((resolve) => setTimeout(() => resolve(null), hard ? 8000 : 5000)),
      ]);
      if (!r || !r.ok || !r.text) return null;
      return r;
    } catch (e) {
      return null;
    } finally {
      dfyLlmRelease();
    }
  }
  // v5.6.7 难句回译校验：译文回译源语与原意比对。校验通道不可用返回
  // checked:false（照常锁定）；明确对不上返回 same:false 触发重译。
  async function dfyBackCheck(source, translation, sl, provider) {
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
        return { checked: false };
      }
      const r = await Promise.race([
        chrome.runtime.sendMessage({
          type: 'dfy-llm-backcheck', source, translation,
          sl: detectSourceLang(source, sl), provider: provider || '',
        }),
        new Promise((resolve) => setTimeout(() => resolve(null), 9000)),
      ]);
      if (!r || !r.checked) return { checked: false };
      return { checked: true, same: !!r.same };
    } catch (e) { return { checked: false }; }
  }

  // 免费链路（Google/本机/MyMemory）：永不带上下文（防泄露扩散到免费服务）
  async function translateFree(original, sl, tl) {
    // 个人纠正记忆（免费链路）：先在原文上占位（prepareSource 会先纠错拼，
    // 如 тонаж->тоннаж，用户条目按原说法写也能命中），译后还原固定译法
    let glossed = original;
    const glossSaved = [];
    for (const e of dfyUserGlossary) {
      if (e.from && glossed.includes(e.from)) {
        glossSaved.push(e.to);
        glossed = glossed.split(e.from).join('[[DFYG' + glossSaved.length + ']]');
      }
    }
    let prepared = prepareSource(glossed, sl, tl);
    const restoreGloss = (t) => {
      let out = String(t || '');
      glossSaved.forEach((v, i) => {
        out = out.replace(new RegExp('\\[\\[\\s*DFYG\\s*' + (i + 1) + '\\s*\\]\\]', 'gi'), v);
      });
      return out;
    };
    const protectedPart = protectCritical(prepared, false);
    const finish = (raw) => restoreGloss(polishTranslation(
      restoreCritical(raw, protectedPart.saved), original, sl, tl));
    const googleJob = viaGoogle(protectedPart.text, sl, tl).then(finish);
    const localJob = viaChromeTranslator(protectedPart.text, sl, tl)
      .then((raw) => (raw ? finish(raw) : null)).catch(() => null);
    let googleOut = null; let googleErr = null;
    try { googleOut = await googleJob; } catch (e) { googleErr = e; }
    const localOut = await localJob;
    let out = googleOut;
    if (localOut && (!out ||
        scoreTranslation(localOut, original, sl, tl) >
          scoreTranslation(out, original, sl, tl) + 4)) {
      out = localOut;
    }
    if (!out) {
      out = finish(await viaBackup(protectedPart.text, sl, tl));
    }
    if (!preservesCritical(original, out)) {
      try {
        const hardP = protectCritical(prepared, true);
        const retry = restoreGloss(polishTranslation(
          restoreCritical(await viaGoogle(hardP.text, sl, tl), hardP.saved),
          original, sl, tl));
        if (preservesCritical(original, retry) ||
            scoreTranslation(retry, original, sl, tl) >
              scoreTranslation(out, original, sl, tl)) {
          out = retry;
        }
      } catch (e) { /* 保留已有译文 */ }
    }
    if (!out) throw googleErr || new Error('empty translation');
    return normalizeZh(out);
  }

  // v5.6.9 显示简化：只给最准确的一个译文。locked 状态只在后台管缓存/
  // 自动升级，绝不拼进显示文本；旧缓存若带未锁定后缀，显示前剥掉。
  const dfyDisplayZh = (t) => normalizeZh(String(t || '')
    .replace(/\n?（未锁定：[^）]*）\s*$/, ''));
  // 返回 {text, llm, locked}。locked=false：难句回译未过 / 数字核对未过 /
  // 免费链路降档——只留会话缓存不进长久缓存；免费译文大模型可用后自动
  // 升级替换并锁定（见 dfyScheduleUpgrade，上限+冷却）。
  // 单模型结果过数字核对（难句再过回译）即锁定，不反复重试烧额度。
  async function translateNatural(text, sl, tl, opts) {
    const original = String(text || '').trim();
    const inbound = !!(opts && opts.inbound);
    const phrase = (sl === 'zh-CN' || sl === 'zh') &&
      DFY_PHRASE_TRANSLATIONS[original] && DFY_PHRASE_TRANSLATIONS[original][tl];
    if (phrase) return { text: phrase, llm: false, locked: true };
    const context = inbound && Array.isArray(opts.context) ? opts.context : [];
    const hard = inbound && dfyIsHardSentence(original, opts);
    const cleanLlm = (raw) => {
      if (!raw) return null;
      const out = normalizeZh(polishTranslation(String(raw).trim(), original, sl, tl));
      return (out && preservesCritical(original, out) &&
        scoreTranslation(out, original, sl, tl) > 0) ? out : null;
    };
    const unlocked = (out) => ({ text: out, llm: true, locked: false });

    if (dfyLlmEnabled) {
      let r = await viaLlm(original, sl, tl, opts && opts.voice,
        { context, hard });
      let out = r && cleanLlm(r.text);
      // v5.6.8 数字核对：不一致带 retry 重译一次，仍不一致未锁定
      if (out && !dfyNumbersOk(original, out)) {
        const r2 = await viaLlm(original, sl, tl, opts && opts.voice,
          { context, hard, retry: true });
        const out2 = r2 && cleanLlm(r2.text);
        if (out2 && dfyNumbersOk(original, out2)) { out = out2; r = r2; }
        else return unlocked(out2 || out);
      }
      if (out && hard) {
        // 难句回译校验：对不上带 retry 提示重译一次，再校验
        let check = await dfyBackCheck(original, out, sl, r.provider);
        if (check.checked && !check.same) {
          const r2 = await viaLlm(original, sl, tl, opts && opts.voice,
            { context, hard, retry: true });
          const out2 = r2 && cleanLlm(r2.text);
          if (out2 && dfyNumbersOk(original, out2)) {
            check = await dfyBackCheck(original, out2, sl, r2.provider);
            if (!check.checked || check.same) {
              return { text: out2, llm: true, locked: true };
            }
            return unlocked(out2);
          }
          return unlocked(out);
        }
      }
      if (out) return { text: out, llm: true, locked: true };
    }
    // 免费链路降档：未锁定，大模型可用后自动升级；数字不对先硬保护重译一次
    let freeOut = await translateFree(original, sl, tl);
    if (!dfyNumbersOk(original, freeOut)) {
      try {
        const retryOut = await translateFree(original, sl, tl);
        if (dfyNumbersOk(original, retryOut)) freeOut = retryOut;
        else return { text: freeOut, llm: false, locked: false, free: true };
      } catch (e) { /* 保留已有译文 */ }
    }
    return { text: freeOut, llm: false, locked: false, free: true };
  }

  // v5.6.6 缓存键：规则版本+语种方向+voice标记+强哈希，不再按引擎分档——
  // 任一引擎第一次译定即锁定，限流回退的免费译文下次也不重试大模型换措辞。
  // 规则大改时升前缀（如 v567）即可作废；旧 v565 条目命中后迁移到新键延续措辞。
  // v5.6.7 缓存键含上下文哈希：同一病句在不同上下文下意思不同，可分别定版；
  // 无上下文时键与 v5.6.6 完全一致，旧锁定译文继续命中。
  const dfyCtxHashOf = (context) => (Array.isArray(context) && context.length)
    ? ':ctx' + strongHashOf(context.join('\n')) : '';
  const dfyCacheKeyOf = (text, sl, tl, voice, context) =>
    'v566:' + sl + '>' + tl + ':' + (voice ? 'voice:' : '') +
    strongHashOf(text) + dfyCtxHashOf(context) + dfyGlossaryHash();
  function dfyLookupCache(text, sl, tl, voice, context) {
    const key = dfyCacheKeyOf(text, sl, tl, voice, context);
    if (cache.has(key)) return cache.get(key);
    const legacy = ['v565:llm:', 'v565:free:'].map((p) =>
      p + sl + '>' + tl + ':' + (voice ? 'voice:' : '') + hashOf(text));
    for (const lk of legacy) {
      if (cache.has(lk)) {
        const v = cache.get(lk);
        cache.set(key, v); persistCache(); // 迁移：旧措辞延续进长久缓存
        return v;
      }
    }
    return null;
  }
  // 未锁定译文（难句回译未过）只留本次会话，不进长久缓存，下次打开重译
  const dfySessionCache = new Map();
  // v5.6.8 免费译文自动升级：大模型可用后后台重译替换并锁定，不弹窗不打扰。
  // 每条最多3次，冷却 60秒/5分/15分；Key 刚填上时 dfyKickUpgrades 立刻试。
  const dfyUpgradeState = new Map(); // key -> {tries, next, text, sl, tl, opts}
  let dfyUpgradeTimer = null;
  function dfyScheduleUpgrade(key, text, sl, tl, opts) {
    if (!dfyUpgradeState.has(key)) {
      dfyUpgradeState.set(key, { tries: 0, next: Date.now() + 60000,
        text, sl, tl, opts });
    }
    dfyArmUpgradeTimer();
  }
  function dfyArmUpgradeTimer() {
    if (dfyUpgradeTimer || !dfyUpgradeState.size) return;
    dfyUpgradeTimer = setTimeout(() => {
      dfyUpgradeTimer = null; dfyRunUpgrades();
    }, 30000);
    if (dfyUpgradeTimer && dfyUpgradeTimer.unref) dfyUpgradeTimer.unref();
  }
  async function dfyRunUpgrades() {
    if (!dfyLlmEnabled) { dfyArmUpgradeTimer(); return; }
    const now = Date.now();
    for (const [key, st] of [...dfyUpgradeState]) {
      if (st.next > now) continue;
      if (st.tries >= 3) { dfyUpgradeState.delete(key); continue; }
      st.tries++;
      try {
        const r = await translateNatural(st.text, st.sl, st.tl, st.opts);
        if (r.locked) {
          cache.set(key, r.text); persistCache();
          dfySessionCache.delete(key);
          dfyUpgradeState.delete(key);
          if (typeof scan === 'function') scan(); // 页面上未锁定块换成定版
          continue;
        }
      } catch (e) { /* 下个冷却再试 */ }
      st.next = Date.now() + [60000, 300000, 900000][Math.min(st.tries, 2)];
    }
    dfyArmUpgradeTimer();
  }
  function dfyKickUpgrades() {
    dfyUpgradeState.forEach((st) => { st.next = 0; });
    return dfyRunUpgrades();
  }
  function translateWithMeta(text, sl, tl, opts) {
    const voice = !!(opts && opts.voice);
    const context = (opts && opts.inbound && Array.isArray(opts.context))
      ? opts.context : [];
    const key = dfyCacheKeyOf(text, sl, tl, voice, context);
    const hit = dfyLookupCache(text, sl, tl, voice, context);
    if (hit) return Promise.resolve({ text: hit, locked: true, cached: true });
    if (dfySessionCache.has(key)) {
      return Promise.resolve({ text: dfySessionCache.get(key), locked: false, cached: true });
    }
    if (pending.has(key)) return pending.get(key);
    const f = failInfo.get(key);
    if (f && (f.n >= 3 || Date.now() < f.next)) return Promise.reject(new Error('backoff'));
    const job = (async () => {
      await dfyWaitCache(); // 长久缓存没读回前不抢翻，防隔天重翻换措辞
      const hit2 = dfyLookupCache(text, sl, tl, voice, context);
      if (hit2) return { text: hit2, locked: true, cached: true };
      const r = await translateNatural(text, sl, tl, opts);
      if (r.locked === false) {
        dfySessionCache.set(key, r.text);
        if (r.free) dfyScheduleUpgrade(key, text, sl, tl, opts);
      } else { cache.set(key, r.text); persistCache(); }
      return r;
    })();
    pending.set(key, job);
    job.then(() => pending.delete(key), () => {
      pending.delete(key);
      const n = ((failInfo.get(key) || {}).n || 0) + 1;
      failInfo.set(key, { n, next: Date.now() + n * 15000 });
    });
    return job;
  }
  function translate(text, sl, tl, opts) {
    return translateWithMeta(text, sl, tl, opts).then((r) => r.text);
  }
  const cachedZh = (text, context) => {
    const hit = dfyLookupCache(text, 'auto', 'zh-CN', false, context) ||
      dfySessionCache.get(dfyCacheKeyOf(text, 'auto', 'zh-CN', false, context));
    return hit ? dfyDisplayZh(hit) : null;
  };

  // ---------- 消息行定位（多重兜底） ----------
  function mainRoot() { return document.querySelector('#main') || document.body; }

  function rowOf(el) {
    if (!el) return null;
    return el.closest('[data-id]') || el.closest('.message-in,.message-out') ||
      el.closest('[role="row"]') || null;
  }
  function isOutgoing(row) {
    if (!row) return false;
    // data-id：行本身、祖先行、或行内后代任一处
    const idEls = [row, row.closest && row.closest('[data-id]'),
      row.querySelector && row.querySelector('[data-id]')].filter(Boolean);
    for (const el of idEls) {
      const id = el.getAttribute && el.getAttribute('data-id');
      if (id && /^true[_-]/.test(id)) return true;
      if (id && /^false[_-]/.test(id)) return false;
    }
    if (row.classList && row.classList.contains('message-out')) return true;
    if (row.classList && row.classList.contains('message-in')) return false;
    if (row.querySelector && row.querySelector('.message-out')) return true;
    const pre = row.querySelector && row.querySelector('[data-pre-plain-text]');
    if (pre) {
      const v = pre.getAttribute('data-pre-plain-text') || '';
      if (/\]\s*(你|You|Вы)\s*[:：]/.test(v)) return true;
    }
    // 已送达/已读勾只出现在自己发的消息上（图标名+无障碍标签都查）
    if (row.querySelector && row.querySelector(
      '[data-icon="msg-dblcheck"],[data-icon="msg-check"],[data-icon="msg-time"],' +
      '[data-icon*="dblcheck"],[aria-label*="已读"],[aria-label*="已送达"],' +
      '[aria-label*="已发送"],[aria-label*="Read"],[aria-label*="Delivered"]')) return true;
    // 气泡定位：从正文元素一路向上走到行（含行本身），逐层查对齐与底色。
    // v2.2 只从 .copyable-text 查4层且遇灰就 return false：copyable-text 本身常透明、
    // 真正绿底在更外层气泡 div 上，4层内先撞到灰色祖先就误判对方。v2.3 走完整条链，
    // 绿底优先于灰底（任一层绿=自己），且排除自家译文块的绿底干扰。
    const textEl = row.querySelector &&
      (row.querySelector('span.selectable-text,.selectable-text,.copyable-text') || row.firstElementChild);
    let bubble = null;
    let sawGrey = false;
    for (let cur = textEl; cur; cur = cur.parentElement) {
      if (cur.classList && cur.classList.contains('dfy-translation')) { /* 跳过自家块 */ }
      else {
        const cs = getComputedStyle(cur);
        if (cs.alignSelf === 'flex-end' || cs.justifyContent === 'flex-end' ||
            cs.marginLeft === 'auto') return true;
        const m = (cs.backgroundColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (m && (m[4] === undefined || +m[4] > 0.05)) {
          const r = +m[1], g = +m[2], b = +m[3];
          if (g > r + 10 && g >= b - 4) { bubble = cur; return true; } // 绿底=自己
          if (Math.abs(r - g) < 14 && Math.abs(g - b) < 18) { sawGrey = true; if (!bubble) bubble = cur; }
        }
      }
      if (cur === row) break;
    }
    // 几何兜底：气泡明显靠右=自己，靠左=对方（全宽系统消息不判）
    const geoEl = bubble || textEl;
    if (geoEl && row.getBoundingClientRect) {
      const rr = row.getBoundingClientRect(), br = geoEl.getBoundingClientRect();
      if (rr.width > 0 && br.width > 0 && br.width < rr.width * 0.88) {
        const leftGap = br.left - rr.left, rightGap = rr.right - br.right;
        if (rightGap + 24 < leftGap) return true;
        if (leftGap + 24 < rightGap) return false;
      }
    }
    if (sawGrey) return false;
    return false; // 仍判不出当来信（宁多译不漏译），但上面任一自己信号已足够强
  }

  function cleanText(t) {
    let s = (t || '').replace(/\u200e|\u200f/g, '').trim();
    s = s.replace(/^(你|You|Вы)\s*[:：]\s*/, '');                 // 无障碍前缀
    s = s.replace(/^\+?[\d][\d\s\-()]{5,}\s*[:：]\s*/, '');        // “号码：”前缀
    s = s.replace(/\s*\d{1,2}:\d{2}(\s?[AP]M)?\s*$/i, '');         // 尾部时间戳
    s = s.split(/\n\s*(译|译文|中文翻译)\s*[:：]/)[0];              // 截掉混入的译文段，绝不再译译文
    s = s.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim(); // 规范化空白，缓存key稳定
    return s;
  }
  const isJunk = (s) =>
    !s || s.length < 2 || /^\d{1,2}:\d{2}(\s?[AP]M)?$/i.test(s) ||
    /^\d+:\d{2}$/.test(s) || /^[\d\s.,:%+\-/()]+$/.test(s);

  // 从气泡里抽正文：copyable-text 正文容器整条结构化抽取（多段/列表/链接/
  // 电话全保留）-> selectable-text 全部拼接 -> span[dir] 全部拼接。
  // v5.6.4 修长消息只翻最后一句：旧版 pick() 在多个正文节点里只取最后一个
  // 可译节点，STOLYAR.KG 多段自动回复每段一个 selectable-text，结果只译了
  // 列表最后一项「город или район」，链接/电话又被判 junk 跳过。
  const inQuote = (el) => !!(el.closest &&
    el.closest('[data-testid*="quoted" i],[data-testid*="quote" i],.quoted-mention'));
  // 结构化抽文本：<br>/块级元素转换行，列表项保留，链接电话原样。
  function structuredText(el) {
    let out = '';
    const walk = (node) => {
      node.childNodes.forEach((child) => {
        if (child.nodeType === 3) { out += child.textContent; return; }
        if (child.nodeType !== 1) return;
        const tag = child.tagName;
        if (tag === 'BR') { out += '\n'; return; }
        if (tag === 'IMG') {
          const alt = child.getAttribute && child.getAttribute('alt');
          if (alt && /\p{L}/u.test(alt) && alt.length <= 8) out += alt; // emoji alt
          return;
        }
        const block = /^(DIV|P|LI|UL|OL|BLOCKQUOTE|TR)$/.test(tag);
        if (block && out && !out.endsWith('\n')) out += '\n';
        walk(child);
        if (block && !out.endsWith('\n')) out += '\n';
      });
    };
    walk(el);
    return out;
  }
  function extractText(row) {
    // 只认 WhatsApp 消息正文节点（selectable-text / copyable-text），绝不全行
    // 兜底抓文本：纯手机号被判 junk 后旧版会继续扫整行，把别家扩展注入的
    // “ic-扩展-更多”等 UI 文案当正文翻译（杨总截图实证）。正文节点存在但
    // 内容是号码/链接/数字时，它就是权威正文，直接返回给 skipText 跳过。
    const clone = row.cloneNode(true);
    clone.querySelectorAll(
      '.dfy-translation,.dfy-voice-wrap,#dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-customers,' +
      'button,[role="button"],[role="menu"],[role="menuitem"],svg,[data-icon],' +
      '[aria-hidden="true"],[data-testid*="action" i],[data-testid*="menu" i],' +
      '[data-testid*="reaction" i],[data-testid*="status" i],[data-testid*="time" i],' +
      '[class*="extension" i],[id*="extension" i],[class*="inject" i],[id*="inject" i]'
    ).forEach((n) => n.remove());
    clone.querySelectorAll('div,span,p').forEach((n) => {
      const t = (n.textContent || '').trim();
      if (/^(译|译文)\s*[:：]/.test(t) && n.children.length === 0) n.remove();
    });

    // 全部正文节点按顺序拼成整条，绝不只取最后一段。嵌套节点只留最外层
    // 防重复，相邻完全相同段去重（虚拟列表重渲染偶有双份）。
    const joinAll = (candidates) => {
      const clean = candidates.map(cleanText).filter(Boolean)
        .filter((t, i, a) => i === 0 || t !== a[i - 1]);
      if (!clean.length) return null;
      return { text: clean.join('\n') };
    };
    const outermost = (els) => els.filter((el) =>
      !els.some((o) => o !== el && o.contains && o.contains(el)));

    // 首选 copyable-text 正文容器：整条消息都在里面，多段/列表/链接/电话
    // 一次抽全。引用框内的排除；多个容器（每段一个）按顺序全拼。
    const boxes = outermost([...clone.querySelectorAll('.copyable-text')]
      .filter((el) => !inQuote(el)));
    if (boxes.length) {
      const found = joinAll(boxes.map(structuredText));
      if (found) return found;
    }

    const selectable = outermost([...clone.querySelectorAll('span.selectable-text, .selectable-text')]
      .filter((el) => !inQuote(el)));
    if (selectable.length) return joinAll(selectable.map(structuredText));

    const copyableSpans = outermost([...clone.querySelectorAll('.copyable-text span[dir]')]
      .filter((el) => !inQuote(el)));
    if (copyableSpans.length) return joinAll(copyableSpans.map(structuredText));

    // 最后兜底也只在 copyable-text 正文容器内找文本节点，不扫整行 UI。
    const candidates = [];
    clone.querySelectorAll('.copyable-text').forEach((box) => {
      if (inQuote(box)) return;
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const p = node.parentElement;
        if (!p || p.closest('button,script,style') || inQuote(p)) continue;
        candidates.push(node.textContent);
      }
    });
    return joinAll(candidates);
  }
  function insertAnchor(row) {
    // 带引用回复时第一个 selectable-text 在引用框里，译文挂进去会被引用区截断/隐藏
    // (v2.3 实测)。只认引用框外的正文，取最后一个(正文在引用之后，与 extractText 一致)；
    // 兜底的 copyable-text 同样排除引用框内的，实在找不到才挂行尾。
    const els = [...row.querySelectorAll('span.selectable-text,.selectable-text')]
      .filter((el) => !inQuote(el));
    const el = els[els.length - 1];
    if (el) {
      const anchor = el.closest('.copyable-text') || el.parentElement;
      if (anchor && !inQuote(anchor)) return anchor;
    }
    const copyable = [...row.querySelectorAll('.copyable-text')].filter((el) => !inQuote(el));
    return copyable[copyable.length - 1] || row.firstElementChild || row;
  }

  function collectRows() {
    const root = mainRoot();
    const rows = new Set();
    root.querySelectorAll('[data-id]').forEach((el) => {
      const id = el.getAttribute('data-id') || '';
      if (/^(true|false)[_-]/.test(id) || id.includes('@')) rows.add(el);
    });
    root.querySelectorAll('.message-in,.message-out').forEach((el) => rows.add(el));
    root.querySelectorAll('.copyable-text[data-pre-plain-text], span.selectable-text').forEach((el) => {
      const r = rowOf(el) || el.parentElement;
      if (r) rows.add(r);
    });
    // 排除标题栏（群成员名单）和输入区，避免误译/误加按钮
    rows.forEach((r) => { if (r.closest && r.closest('header,footer')) rows.delete(r); });
    // 去嵌套：同一气泡被 [data-id]/.message-*/父级兜底重复收集时只留最外层，
    // 否则每层各插一个译文块、互相把对方译文当原文（越叠越大）。
    const list = [...rows];
    const outer = list.filter((r) => !list.some((o) => o !== r && o.contains && o.contains(r)));
    // 只处理视口及上下各一屏内的行，减少扫描与重排
    const vh = window.innerHeight || 800;
    return new Set(outer.filter((r) => {
      const rect = r.getBoundingClientRect && r.getBoundingClientRect();
      return !rect || (rect.bottom > -vh && rect.top < vh * 2);
    }));
  }

  // ---------- 1) 来信文字实时翻译 ----------
  function insertTranslation(row, text, zh, mine) {
    const hash = hashOf(text);
    // 每行最多一个译文块：插入前清掉全部旧块（含旧版/重复插入的）
    row.querySelectorAll('.dfy-translation').forEach((n) => n.remove());
    if (!zh || zh === text) return;
    ensureStyle();
    const div = document.createElement('div');
    div.className = 'dfy-translation';
    div.dataset.dfyHash = hash;
    div.dataset.dfyMine = mine ? '1' : '0';
    div.dataset.dfyTheme = themeOf(row);
    const body = document.createElement('span');
    body.className = 'dfy-translation-body';
    body.textContent = dfyDisplayZh(zh);
    // v5.6.9 重译默认隐藏：悬停出现；触屏点译文块切换出现
    div.onclick = () => div.classList.toggle('dfy-show-redo');
    const redo = document.createElement('button');
    redo.type = 'button';
    redo.className = 'dfy-retranslate';
    redo.textContent = '重译';
    redo.title = '清掉这条的锁定译文，重新翻译';
    redo.onclick = (ev) => {
      ev.stopPropagation();
      redo.disabled = true; redo.textContent = '重译中…';
      const ctx = dfyContextForRow(row, text);
      const key = dfyCacheKeyOf(text, 'auto', 'zh-CN', false, ctx);
      cache.delete(key); dfySessionCache.delete(key);
      dfyUpgradeState.delete(key); failInfo.delete(key);
      delete row.dataset.dfyDone; delete row.dataset.dfyPending;
      persistCache();
      processRow(row);
    };
    div.append(body, redo);
    insertAnchor(row).appendChild(div);
    row.dataset.dfyDone = hash; // 标记完成：同hash永不重请求/重排
    rowHash.set(row, hash);
  }
  // v5.6.8 上下文：同聊天最近约6条原文，只帮模型理解病句省略（如
  // 「В Китае у вас как угодно」+下句要样品 => 要什么样有什么样）。
  // extractText 已剔除扩展自注入译文块，绝不把自家译文当上下文；
  // 上下文只随大模型请求走，免费链路不带。取不到就空数组照旧翻译。
  function dfyContextForRow(row, selfText) {
    try {
      const root = mainRoot();
      const rows = [...root.querySelectorAll('[data-id]')]
        .filter((el) => {
          const id = el.getAttribute('data-id') || '';
          return /^(true|false)[_-]/.test(id) || id.includes('@');
        })
        .filter((el) => !(el.closest && el.closest('header,footer')));
      const outer = rows.filter((r) => !rows.some((o) => o !== r && o.contains && o.contains(r)));
      outer.sort((a, b) => {
        const ra = a.getBoundingClientRect && a.getBoundingClientRect();
        const rb = b.getBoundingClientRect && b.getBoundingClientRect();
        return ((ra && ra.top) || 0) - ((rb && rb.top) || 0);
      });
      let idx = outer.indexOf(row);
      if (idx < 0) idx = outer.findIndex((r) => r.contains(row) || row.contains(r));
      if (idx < 0) return [];
      // v5.6.8 加深：最近约6条（前4后2，按时间顺序），每条240字总长1200字
      const out = [];
      for (const j of [idx - 4, idx - 3, idx - 2, idx - 1, idx + 1, idx + 2]) {
        if (j < 0 || j >= outer.length) continue;
        const found = extractText(outer[j]);
        if (!found) continue;
        const t = found.text.trim().slice(0, 240);
        if (!t || t === selfText || isJunk(t) || /中文翻译\s*[:：]/.test(t)) continue;
        if (!out.includes(t)) out.push(t);
      }
      while (out.length > 1 && out.join('\n').length > 1200) out.shift();
      return out.slice(-6);
    } catch (e) { return []; }
  }
  function processRow(row) {
    if (row.closest && row.closest('header,footer')) return;
    const mine = isOutgoing(row);
    if (mine && !translateMine) {
      row.querySelectorAll('.dfy-translation').forEach((n) => n.remove());
      delete row.dataset.dfyDone;
      return;
    }
    const found = extractText(row);
    if (!found) {
      row.querySelectorAll('.dfy-translation').forEach((n) => n.remove());
      delete row.dataset.dfyDone;
      return;
    }
    const text = found.text;
    // 已带中文翻译、或以中文为主：不译（防俄文+中文翻译的自发消息被反复追加）
    if (/中文翻译\s*[:：]/.test(text) || isChinese(text) || skipText(text)) {
      row.querySelectorAll('.dfy-translation').forEach((n) => n.remove());
      return;
    }
    const hash = hashOf(text);
    const context = dfyContextForRow(row, text);
    const blocks = row.querySelectorAll('.dfy-translation');
    if (row.dataset.dfyDone === hash) {
      // 已完成同文：绝不重请求。块被冲掉从缓存补回；免费未锁定译文被大模型
      // 升级定版后，缓存与块上文字不同就原地换成定版（v5.6.8）。
      if (blocks.length > 1) [...blocks].slice(1).forEach((n) => n.remove());
      const hit = cachedZh(text, context);
      if (blocks.length === 0) {
        if (hit) insertTranslation(row, text, hit, mine);
      } else if (hit) {
        const bodyEl = blocks[0].querySelector('.dfy-translation-body');
        if (bodyEl && bodyEl.textContent !== normalizeZh(hit)) {
          insertTranslation(row, text, hit, mine);
        }
      }
      return;
    }
    if (blocks.length === 1 && blocks[0].dataset.dfyHash === hash) {
      blocks[0].dataset.dfyMine = mine ? '1' : '0';
      row.dataset.dfyDone = hash; rowHash.set(row, hash); return; // 收养已有块
    }
    // 缓存优先（含长久缓存/旧 session 迁移）：命中同步插入，零请求、措辞不变
    const hit = cachedZh(text, context);
    if (hit) { insertTranslation(row, text, hit, mine); return; }
    if (row.dataset.dfyPending === hash) return; // 同行同文请求中，不重复发
    row.dataset.dfyPending = hash;
    translate(text, 'auto', 'zh-CN', { inbound: true, context }).then((zh) => {
      delete row.dataset.dfyPending;
      const now = extractText(row); // 行被虚拟列表复用给别的消息时不插入
      if (!now || hashOf(now.text) !== hash || (!translateMine && isOutgoing(row))) return;
      insertTranslation(row, text, zh, mine);
    }).catch(() => { delete row.dataset.dfyPending; /* failInfo退避控制重试 */ });
  }

  // ---------- 3) 语音消息按钮 ----------
  // v2.7 语音抓取：WhatsApp Web 播放语音时，解密后的音频常只存在于页面 JS 的
  // Audio 对象 / blob: URL 里，气泡 DOM 里未必有 <audio>（v2.6 只查 DOM 所以抓不到）。
  // 扩展版由 manifest 的 MAIN world 脚本 page-hook.js 在页面世界 hook
  // URL.createObjectURL / HTMLMediaElement.play / window.Audio，内容脚本经
  // postMessage 向它要音频；Tampermonkey 版本身就在页面世界，直接注入同一段钩子。
  // 限制（如实）：钩子必须在播放/解密之前装好（document_start）；若 WhatsApp 改用
  // WebAudio/MediaSource 流式解码且不产生 blob，仍可能抓不到，此时给下载/转发兜底。
  // 转写在本地助手 127.0.0.1:8765，助手必须和浏览器同一台电脑（Windows 双击
  // helper/启动语音助手.bat），没开时明确提示，不假装翻译。
  //__DFY_PAGE_HOOK_START__
  function dfyPageHookMain() {
    if (window.__dfyPageHookInstalled) return;
    window.__dfyPageHookInstalled = true;
    var captures = []; // {id, src, blob, type, time, duration, size}
    var seq = 0;
    // v4.9.1 静默翻译：内容脚本抓取前 armSilent，窗口内任何 play() 在出声前
    // 同步静音（muted+volume=0），抓完 pauseAll 暂停并恢复原音量——翻译不出声，
    // 用户之后手动播放不受影响。
    var silentUntil = 0, silentEls = [];
    function silence(el) {
      if (!el || Date.now() > silentUntil) return;
      try {
        if (!el.__dfySilent) {
          el.__dfySilent = true;
          el.__dfyPrevMuted = el.muted; el.__dfyPrevVol = el.volume;
          silentEls.push(el);
        }
        el.muted = true; el.volume = 0;
      } catch (e) { /* ignore */ }
    }
    function unsilenceAll() {
      silentEls.forEach(function (el) {
        try {
          el.muted = !!el.__dfyPrevMuted;
          el.volume = (typeof el.__dfyPrevVol === 'number' && el.__dfyPrevVol > 0) ? el.__dfyPrevVol : 1;
          el.__dfySilent = false;
        } catch (e) { /* ignore */ }
      });
      silentEls = [];
    }
    function meta(c) {
      return { id: c.id, src: c.src || '', type: c.type || '', time: c.time,
               lastPlay: c.lastPlay || 0,
               duration: c.duration || 0, size: c.size || 0 };
    }
    function addCapture(part) {
      // 同一 src/blob 去重。v3.3.1：绝不刷新创建时间——旧捕获被 play/loadedmetadata
      // 碰一下就变“最新”，正是多条语音串成同一条转写的根源；播放时刻单独记 lastPlay。
      for (var i = 0; i < captures.length; i++) {
        var c = captures[i];
        if ((part.src && c.src === part.src) || (part.blob && c.blob === part.blob)) {
          if (part.duration) c.duration = part.duration;
          if (part.blob && !c.blob) { c.blob = part.blob; c.size = part.blob.size; c.type = part.blob.type || c.type; }
          if (part.play) c.lastPlay = Date.now();
          return c;
        }
      }
      var cap = { id: ++seq, src: part.src || '', blob: part.blob || null,
                  type: part.type || (part.blob && part.blob.type) || '',
                  time: Date.now(), lastPlay: part.play ? Date.now() : 0, duration: part.duration || 0,
                  size: part.size || (part.blob ? part.blob.size : 0) };
      captures.push(cap);
      if (captures.length > 12) captures.splice(0, captures.length - 12);
      try { window.postMessage({ __dfy: 'captured', meta: meta(cap) }, location.origin); } catch (e) { /* ignore */ }
      return cap;
    }
    // 1) 解密后建 blob URL 的那一刻直接留住 Blob 本体（最可靠）
    try {
      var origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = function (obj) {
        var url = origCreate(obj);
        try {
          if (obj instanceof Blob && (!obj.type || /^audio\//.test(obj.type)) && obj.size > 1024) {
            addCapture({ src: url, blob: obj });
          }
        } catch (e) { /* ignore */ }
        return url;
      };
    } catch (e) { /* ignore */ }
    // 2) 任何 media 元素 play() 时记录 src（包括不在 DOM 里的 detached Audio）
    function watchMedia(el) {
      if (!el || el.__dfyWatched) return;
      try { el.__dfyWatched = true; } catch (e) { return; }
      var record = function (isPlay) {
        var src = el.currentSrc || el.src || '';
        if (src) addCapture({ src: src, play: !!isPlay, duration: isFinite(el.duration) ? el.duration : 0 });
      };
      el.addEventListener('loadedmetadata', function () { record(false); });
      el.addEventListener('play', function () { silence(el); record(true); });
      record();
    }
    try {
      var origPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { silence(this); watchMedia(this); return origPlay.apply(this, arguments); };
    } catch (e) { /* ignore */ }
    try {
      var OrigAudio = window.Audio;
      var AudioProxy = function (src) {
        var el = src ? new OrigAudio(src) : new OrigAudio();
        watchMedia(el);
        return el;
      };
      AudioProxy.prototype = OrigAudio.prototype;
      window.Audio = AudioProxy;
    } catch (e) { /* ignore */ }
    // 3) DOM 里出现的 <audio> 也盯住
    try {
      var mo = new MutationObserver(function () {
        document.querySelectorAll('audio').forEach(watchMedia);
      });
      var startMo = function () { if (document.documentElement) mo.observe(document.documentElement, { childList: true, subtree: true }); };
      if (document.documentElement) startMo(); else document.addEventListener('DOMContentLoaded', startMo);
    } catch (e) { /* ignore */ }
    function blobToB64(blob) {
      return blob.arrayBuffer().then(function (buf) {
        var bytes = new Uint8Array(buf), bin = '', CH = 0x8000;
        for (var i = 0; i < bytes.length; i += CH) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
        }
        return btoa(bin);
      });
    }
    window.addEventListener('message', function (ev) {
      if (ev.source !== window || !ev.data || ev.data.__dfy !== 'req') return;
      var reply = function (payload) {
        payload.__dfy = 'res'; payload.id = ev.data.id;
        window.postMessage(payload, location.origin);
      };
      if (ev.data.cmd === 'list') { reply({ ok: true, captures: captures.map(meta) }); return; }
      if (ev.data.cmd === 'armSilent') {
        silentUntil = Date.now() + (ev.data.ms || 9000);
        document.querySelectorAll('audio').forEach(silence);
        setTimeout(function () { if (Date.now() > silentUntil) unsilenceAll(); }, (ev.data.ms || 9000) + 300);
        reply({ ok: true }); return;
      }
      if (ev.data.cmd === 'pauseAll') {
        silentUntil = 0;
        document.querySelectorAll('audio').forEach(function (a) { try { a.pause(); } catch (e) { /* ignore */ } });
        silentEls.forEach(function (a) { try { a.pause(); } catch (e) { /* ignore */ } });
        unsilenceAll();
        reply({ ok: true }); return;
      }
      if (ev.data.cmd === 'get') {
        var cap = null;
        for (var i = 0; i < captures.length; i++) if (captures[i].id === ev.data.captureId) cap = captures[i];
        if (!cap) { reply({ ok: false, error: 'capture gone' }); return; }
        var getBlob = cap.blob ? Promise.resolve(cap.blob)
          : fetch(cap.src).then(function (r) { if (!r.ok) throw new Error('fetch ' + r.status); return r.blob(); });
        getBlob.then(function (blob) {
          if (blob.size > 25 * 1024 * 1024) throw new Error('too large');
          return blobToB64(blob).then(function (b64) {
            reply({ ok: true, b64: b64, type: blob.type || cap.type || 'audio/ogg', size: blob.size });
          });
        }).catch(function (e) { reply({ ok: false, error: String(e && e.message || e) }); });
      }
    });
  }
  //__DFY_PAGE_HOOK_END__
  // 扩展版 MAIN world 脚本已装钩子时这里 ping 得到回应；Tampermonkey 版无回应则内联注入。
  let dfyHookReady = false;
  const dfyPending = new Map();
  const dfyCaptureWaiters = new Set(); // 钩子抓到新音频时唤醒 grab 循环，不用干等轮询
  let dfyReqSeq = 0;
  const dfyOnHookMessage = (ev) => {
    if (ev.source !== window || !ev.data) return;
    if (ev.data.__dfy === 'captured') {
      dfyHookReady = true;
      dfyCaptureWaiters.forEach((w) => w());
      return;
    }
    if (ev.data.__dfy !== 'res') return;
    dfyHookReady = true;
    const p = dfyPending.get(ev.data.id);
    if (p) { dfyPending.delete(ev.data.id); p(ev.data); }
  };
  window.addEventListener('message', dfyOnHookMessage);
  dfyOnDispose(() => window.removeEventListener('message', dfyOnHookMessage));
  function waitCaptureEvent(ms) {
    return new Promise((resolve) => {
      const w = () => { clearTimeout(t); dfyCaptureWaiters.delete(w); resolve(); };
      const t = setTimeout(w, ms);
      dfyCaptureWaiters.add(w);
    });
  }
  function dfyHookRequest(cmd, extra, timeoutMs) {
    return new Promise((resolve) => {
      const id = 'dfy' + (++dfyReqSeq) + '_' + Date.now();
      const timer = setTimeout(() => { dfyPending.delete(id); resolve(null); }, timeoutMs || 3000);
      dfyPending.set(id, (data) => { clearTimeout(timer); resolve(data); });
      window.postMessage(Object.assign({ __dfy: 'req', id, cmd }, extra || {}), location.origin);
    });
  }
  (async () => {
    const pong = await dfyHookRequest('list', null, 800);
    if (!pong) {
      // 页面世界没有钩子（Tampermonkey 版）：内联注入同一段函数。
      // 扩展版若走到这里说明 MAIN world 脚本没生效，内联注入可能被页面 CSP 拦，
      // 拦了也无妨——抓取时会如实提示并给兜底。
      try {
        const s = document.createElement('script');
        s.textContent = '(' + dfyPageHookMain.toString() + ')();';
        (document.head || document.documentElement).appendChild(s);
        s.remove();
      } catch (e) { /* ignore */ }
    }
  })();

  const VOICE_LABEL = /播放语音|播放.*语音留言|play voice|play.*voice message|воспроизвести.*голосов/i;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function findAudioSrc(scope) {
    const list = (scope || document).querySelectorAll('audio');
    for (const a of list) {
      const src = a.currentSrc || a.src || (a.querySelector('source') || {}).src;
      if (src) return src;
    }
    return null;
  }
  function rowDurationSec(row) {
    const slider = row.querySelector('[role="slider"][aria-valuemax],input[type="range"][max]');
    if (slider) {
      const mx = parseFloat(slider.getAttribute('aria-valuemax') || slider.getAttribute('max'));
      if (mx > 0 && mx < 3600) return mx;
    }
    // 气泡里同时有语音时长(0:02)和发送时间(22:54)，误读时间戳会让时长校验失效串话；
    // 取所有 mm:ss 里最小的一个（语音时长通常远小于时钟时间）
    const ms = [...(row.innerText || '').matchAll(/\b(\d{1,2}):([0-5]\d)\b/g)]
      .map((m) => (+m[1]) * 60 + (+m[2])).filter((v) => v > 0);
    return ms.length ? Math.min(...ms) : 0;
  }
  function messageIdOf(row) {
    const els = [row, row.closest && row.closest('[data-id]'),
      row.querySelector && row.querySelector('[data-id]')].filter(Boolean);
    for (const el of els) { const id = el.getAttribute && el.getAttribute('data-id'); if (id) return id; }
    return 'noid';
  }
  // v3.3.1 防串话：只认本次点击之后新建、或被本次点击播放的捕获；
  // 旧版“最近10分钟最新一条”会让所有气泡拿到同一段音频。时长已知且对不上直接排除，
  // 时长未知先拿来用 blob 元数据时长校验（grabAudioBlob 里），对不上拉黑继续等。
  function pickCapture(captures, wantDur, clickAt, excludeIds, before) {
    if (!captures || !captures.length) return null;
    // v5.6.5 防串话：只认本次点击之后新建、或 lastPlay 在点击之后刷新的捕获。
    // before 是点击前快照(id->lastPlay)：旧捕获没被本次点击播放过一律不拿，
    // 旧版 >=clickAt-50 + 取最早，会把上一条刚播过的音频再拿给下一条。
    const pool = captures
      .filter((c) => {
        const ev = Math.max(c.time || 0, c.lastPlay || 0);
        if (ev < clickAt) return false;
        if (before && before.has(c.id) && (c.lastPlay || 0) <= (before.get(c.id) || 0) &&
            (c.time || 0) < clickAt) return false;
        return true;
      })
      .filter((c) => !excludeIds || !excludeIds.has(c.id))
      .sort((a, b) => Math.max(b.time, b.lastPlay || 0) - Math.max(a.time, a.lastPlay || 0));
    if (!pool.length) return null;
    if (wantDur) {
      const tol = Math.max(0.9, wantDur * 0.15);
      const match = pool.find((c) => c.duration && Math.abs(c.duration - wantDur) <= tol);
      if (match) return match;
      const unknown = pool.find((c) => !c.duration);
      return unknown || null; // 已知时长全对不上：宁可等/失败，绝不拿错条
    }
    return pool[0];
  }
  function blobDurationSec(blob) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const a = new Audio();
      let done = false;
      const finish = (v) => { if (!done) { done = true; URL.revokeObjectURL(url); resolve(v); } };
      const timer = setTimeout(() => finish(0), 700); // v3.4：元数据读不出就靠点击归属，别干等2.5秒
      a.addEventListener('loadedmetadata', () => {
        if (isFinite(a.duration) && a.duration > 0) { clearTimeout(timer); finish(a.duration); }
        else { // ogg 常报 Infinity，seek 到尾部逼出真实时长
          a.addEventListener('durationchange', () => {
            if (isFinite(a.duration) && a.duration > 0) { clearTimeout(timer); finish(a.duration); }
          });
          try { a.currentTime = 1e7; } catch (e) { clearTimeout(timer); finish(0); }
        }
      });
      a.addEventListener('error', () => { clearTimeout(timer); finish(0); });
      a.src = url;
    });
  }
  async function durationMatches(blob, wantDur) {
    if (!wantDur) return true;
    const d = await blobDurationSec(blob);
    if (!d) return true; // 元数据读不出时长时靠“点击后捕获+串行队列”保证归属
    return Math.abs(d - wantDur) <= Math.max(0.9, wantDur * 0.15);
  }
  function b64ToBlob(b64, type) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: type || 'audio/ogg' });
  }
  async function blobFromCapture(cap) {
    const res = await dfyHookRequest('get', { captureId: cap.id }, 15000);
    if (res && res.ok && res.b64) return b64ToBlob(res.b64, res.type);
    if (cap.src) { // 兜底：内容脚本直接 fetch blob:/https: 地址
      const r = await fetch(cap.src);
      if (r.ok) return r.blob();
    }
    return null;
  }
  async function grabAudioBlob(row, playBtn) {
    // 调用方 grabQueue 串行执行：同一时刻只点一个气泡的播放，捕获归属才可判定。
    const wantDur = rowDurationSec(row);
    if (!playBtn) return null;
    const label = playBtn.getAttribute('aria-label') || '';
    if (/暂停|pause|пауза/i.test(label)) { // 正在播：先停，再重新点，制造本次播放事件
      playBtn.click(); await sleep(80);
    }
    // v4.9.1 静默：先武装页面钩子静音窗口，再点播放——抓音频不出声。
    await dfyHookRequest('armSilent', { ms: 9000 }, 600);
    const beforeList = await dfyHookRequest('list', null, 300);
    const before = new Map(((beforeList && beforeList.captures) || [])
      .map((c) => [c.id, c.lastPlay || 0]));
    const clickAt = Date.now();
    playBtn.click(); // 只点这一条气泡的播放（已被钩子静音）
    const rejected = new Set();
    let blob = null;
    let domTriedSrc = '';
    // v3.4 提速：先立刻查一次，之后靠钩子 captured 事件唤醒（兜底120ms轮询），
    // 总上限约4秒；旧版固定250ms轮询×24轮，多条语音光抓取就排队近一分钟。
    for (let i = 0; i < 40 && !blob && Date.now() - clickAt < 4500; i++) {
      if (i > 0) await waitCaptureEvent(40);
      const list = await dfyHookRequest('list', null, 300);
      const cap = pickCapture(list && list.captures, wantDur, clickAt, rejected, before);
      if (cap) {
        const b = await blobFromCapture(cap).catch(() => null);
        if (b && b.size > 1024) {
          // 捕获时长已与气泡对上（pickCapture 校验过）就不再读 blob 元数据，省一次等待
          const knownOk = cap.duration && wantDur &&
            Math.abs(cap.duration - wantDur) <= Math.max(0.9, wantDur * 0.15);
          if (knownOk || await durationMatches(b, wantDur)) blob = b;
          else rejected.add(cap.id); // 时长对不上=不是这条，拉黑继续等
        } else rejected.add(cap.id);
      }
      if (!blob && i % 2 === 1) { // DOM 兜底：只看本行内的 audio，同一 src 不重复 fetch
        const src = findAudioSrc(row);
        if (src && src !== domTriedSrc) {
          domTriedSrc = src;
          const r = await fetch(src).catch(() => null);
          if (r && r.ok) {
            const b = await r.blob();
            if (b.size > 1024 && await durationMatches(b, wantDur)) blob = b;
          }
        }
      }
    }
    dfyHookRequest('pauseAll', null, 500);
    document.querySelectorAll('audio').forEach((a) => { try { a.pause(); } catch (e) { /* ignore */ } });
    return blob;
  }
  // 助手请求通道：扩展版经 background service worker 转发（页面 https 直连
  // http://127.0.0.1 会被 Chrome 私有网络/CORS 拦，SW + host_permissions 不受此限）；
  // 油猴版无 SW，走页面直连兜底。
  let helperError = '';
  function classifyHelperError(e) {
    const m = String((e && e.message) || e || '');
    if (/abort|timeout/i.test(m)) return '助手响应超时';
    if (/receiving end|extension context|message port|no response/i.test(m)) return '扩展后台无响应，请在扩展页点刷新';
    if (/failed to fetch|networkerror|load failed/i.test(m)) return '连不上 127.0.0.1:8765（助手未响应或被浏览器拦）';
    return m.slice(0, 80) || '未知错误';
  }
  async function blobToBase64(blob) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  const HELPER_ROUTES = {
    health: ['/health', 'GET', 2500],
    'update-check': ['/update/check', 'GET', 45000],
    'update-apply': ['/update/apply', 'POST', 180000],
    'update-status': ['/update/status', 'GET', 5000],
    transcribe: ['/transcribe', 'POST', 180000],
  };
  async function helperRequest(kind, blob, force, language) {
    const inExt = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.runtime.sendMessage;
    if (inExt) {
      const msg = { type: kind === 'health' ? 'dfy-helper-health'
        : kind === 'update-check' ? 'dfy-update-check'
        : kind === 'update-apply' ? 'dfy-update-apply'
        : kind === 'update-status' ? 'dfy-update-status' : 'dfy-helper-transcribe' };
      if (force) msg.force = true;
      if (blob) { msg.audioBase64 = await blobToBase64(blob); msg.contentType = blob.type || 'audio/ogg'; }
      if (language) msg.language = language;
      let resp;
      const timeoutMs = kind === 'health' ? 4000 : kind === 'update-check' ? 45000
        : kind === 'update-status' ? 6000 : 190000;
      try {
        resp = await Promise.race([
          chrome.runtime.sendMessage(msg),
          new Promise((_, rej) => setTimeout(() => rej(new Error('助手响应超时')), timeoutMs)),
        ]);
      } catch (e) { throw new Error(classifyHelperError(e)); }
      if (!resp) throw new Error('扩展后台无响应，请在扩展页点刷新');
      if (!resp.ok) throw new Error(resp.error || ('助手返回 HTTP ' + resp.status));
      return resp.data || {};
    }
    const route = HELPER_ROUTES[kind] || HELPER_ROUTES.health;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), route[2]);
    try {
      const opts = { method: route[1], signal: ctl.signal };
      if (kind === 'transcribe') {
        opts.headers = { 'Content-Type': blob.type || 'audio/ogg' };
        opts.body = blob;
      }
      const qs = force && kind === 'update-check' ? '?force=1&t=' + Date.now() : (language ? '?lang=' + encodeURIComponent(language) : '');
      const r = await fetch('http://127.0.0.1:8765' + route[0] + qs, { cache: 'no-store', ...opts });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || ('助手返回 HTTP ' + r.status));
      return data;
    } catch (e) { throw new Error(classifyHelperError(e)); }
    finally { clearTimeout(t); }
  }
  // 助手健康状态缓存：开着时语音自动译（像文字一样）；没开时只显示一行小提示，
  // 每 20 秒悄悄复查，用户双击 bat 开好后自动重试，不用再点。
  let helperOk = null; // null=未知 true=开着 false=没开
  let helperModelReady = false;
  let helperCheckedAt = 0;
  let helperCheckPromise = null;
  function helperAlive(force) {
    const now = Date.now();
    const ttl = helperOk ? 60000 : 20000;
    if (!force && helperOk !== null && now - helperCheckedAt < ttl) return Promise.resolve(helperOk);
    if (helperCheckPromise) return helperCheckPromise;
    helperCheckPromise = (async () => {
      let ok = false;
      try { const h = await helperRequest('health'); ok = true; helperError = ''; helperModelReady = h.model_ready !== false; }
      catch (e) {
        ok = false; helperError = classifyHelperError(e);
        console.warn('[dfy] helper health failed:', helperError, e);
      }
      const was = helperOk;
      helperOk = ok; helperCheckedAt = Date.now(); helperCheckPromise = null;
      if (ok && was !== true) setTimeout(() => scanVoice(), 0); // 助手刚开好，自动补译
      return ok;
    })();
    return helperCheckPromise;
  }
  const DFY_IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const DFY_START_SCRIPT = DFY_IS_MAC ? '启动语音助手.command' : '启动语音助手.vbs';
  const DFY_STOP_SCRIPT = DFY_IS_MAC ? '停止语音助手.command' : '停止语音助手.bat';
  const DFY_UPDATE_SCRIPT = DFY_IS_MAC ? '更新扩展.command' : '更新扩展.bat';
  const helperHint = () => '语音助手没开' + (helperError ? '（' + helperError + '）' : '') + '：双击 helper/' + DFY_START_SCRIPT + ' 启动一次就行（完全静默后台，不弹窗口，以后开机自动启动）';
  function showDownloadFallback(out, blob) {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'voice-message.ogg';
    a.textContent = '⬇下载语音';
    a.style.cssText = 'margin-left:8px;color:inherit;opacity:.75;text-decoration:underline;cursor:pointer;white-space:nowrap;';
    out.appendChild(a);
  }
  const voiceEntries = new Set(); // {row, btn, label, out, playBtn}
  // v3.4 提速：抓音频串行（防抢播放，但每条只点一下+事件唤醒，很快），
  // 转写最多2条并行（助手 num_workers=2 配合，单条更快）；同条语音缓存秒出
  let grabQueue = Promise.resolve();
  let transcribeSlots = 2; const transcribeWaiters = [];
  const acquireSlot = () => transcribeSlots > 0 ? (transcribeSlots--, Promise.resolve())
    : new Promise((r) => transcribeWaiters.push(r));
  const releaseSlot = () => { const w = transcribeWaiters.shift(); if (w) w(); else transcribeSlots++; };
  const voiceCache = new Map();
  // v5.6.6：语音转写+译文长久保存（chrome.storage.local/油猴 localStorage），
  // 同一音频哈希隔天命中旧转写旧译文；键只认音频哈希（转发到别的消息也命中，
  // 不再带消息ID）。旧 dfyVoiceCacheV565 的 sha|mid 键迁移为纯 sha 键延续措辞。
  const DFY_VOICE_CACHE_KEY = 'dfyVoiceCacheV566';
  const dfyVoiceKeyOf = (k) => String(k).split('|mid:')[0];
  try { sessionStorage.removeItem('dfyVoiceCacheV32'); } catch (e) { /* 清旧串话缓存 */ }
  try { sessionStorage.removeItem('dfyVoiceCacheV331'); } catch (e) { /* v5.6.5 旧缓存只认消息ID会串话，作废 */ }
  try { Object.entries(JSON.parse(sessionStorage.getItem('dfyVoiceCacheV565') || '{}')).slice(-100)
    .forEach(([k, v]) => voiceCache.set(dfyVoiceKeyOf(k), v)); } catch (e) { /* ignore */ }
  const dfyVoiceCacheReady = dfyDurableGet(DFY_VOICE_CACHE_KEY).then((saved) => {
    if (saved && typeof saved === 'object') {
      Object.entries(saved).forEach(([k, v]) => {
        if (v && typeof v === 'object') voiceCache.set(dfyVoiceKeyOf(k), v);
      });
      saveVoiceCache();
    }
  }).catch(() => {});
  async function voiceKey(blob) {
    try {
      const h = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
      return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { return null; } // 哈希失败就不缓存，绝不用大小当键（会撞）
  }
  let voiceSaveTimer = null;
  function saveVoiceCache() {
    if (voiceSaveTimer) return;
    voiceSaveTimer = setTimeout(() => {
      voiceSaveTimer = null;
      // 最近 300 条/约1.5MB 双上限，写入节流防频繁写存储
      const obj = Object.fromEntries(dfyTrimEntries(voiceCache, 300, 1500000));
      dfyDurableSet(DFY_VOICE_CACHE_KEY, obj);
      try { sessionStorage.setItem('dfyVoiceCacheV565', JSON.stringify(obj)); } catch (e) { /* ignore */ }
    }, 1000);
  }
  function setVoiceOut(out, text, compact) {
    out.textContent = text;
    out.classList.toggle('dfy-compact', !!compact);
    if (compact) out.title = text;
  }
  // v5.6.5 语音转写同音错词纠正（只修明确的 ASR 误听，不猜不确定词）：
  // 如俄语 большинку（不存在的词）是 большинство/большое количество 误听。
  function fixAsrText(text, lang) {
    let t = String(text || '').trim();
    if (/^(ru|uk|kk|ky|tg)$/.test(lang || '')) {
      const pairs = [
        ['большинку', 'большинство'], ['большинства', 'большинства'],
        ['производителем и т.д.', 'производителем и т. д.'],
        ['кодидовой', 'кодовой'], ['украдить', 'указать'],
        ['цузей', ''], ['Китае в вас', 'В Китае у вас'],
        ['как угодно', 'как угодно'],
        // v5.6.8 扩一批俄语门业/物流同音误听（只修明确误听，不猜）
        ['стальная дверь', 'стальная дверь'], ['входная дверь', 'входная дверь'],
        ['турецкий замок', 'турецкий замок'], ['электронный замок', 'электронный замок'],
        ['дверной замок', 'дверной замок'], ['замог', 'замок'], ['замка', 'замка'],
        ['ручька', 'ручка'], ['петли', 'петли'], ['толщина листа', 'толщина листа'],
        ['толшину', 'толщину'], ['образцы', 'образцы'], ['образец', 'образец'],
        ['контейнер', 'контейнер'], ['кантейнер', 'контейнер'], ['контенер', 'контейнер'],
        ['тонаж', 'тоннаж'], ['тоннаж', 'тоннаж'], ['таможня', 'таможня'],
        ['растаможка', 'растаможка'], ['отгрузка', 'отгрузка'], ['отгруска', 'отгрузка'],
        ['загрузка', 'загрузка'], ['загруска', 'загрузка'], ['доставка', 'доставка'],
        ['доствка', 'доставка'], ['фура', 'фура'], ['грузовик', 'грузовик'],
        ['каталог', 'каталог'], ['католог', 'каталог'], ['скидка', 'скидка'],
        ['скитка', 'скидка'], ['предоплата', 'предоплата'], ['оплата', 'оплата'],
        ['аплата', 'оплата'], ['размер', 'размер'], ['расмер', 'размер'],
        ['количество', 'количество'], ['каличество', 'количество'],
        ['цена за штуку', 'цена за штуку'], ['завод в Китае', 'завод в Китае'],
      ];
      for (const [wrong, right] of pairs) {
        if (!wrong || wrong === right) continue;
        t = t.replace(new RegExp('(?<![\\p{L}])' + wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'giu'), right);
      }
      t = t.replace(/\s{2,}/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim();
    }
    return t;
  }
  async function transcribeVoice(entry, auto, force) {
    const { row, btn, label: btnLabel, out, playBtn } = entry;
    const wrap = row.querySelector('.dfy-voice-wrap');
    if (!wrap || wrap.dataset.dfyVoiceState === 'pending' ||
        (wrap.dataset.dfyVoiceState === 'done' && !force)) return;
    // 先查助手再抓音频：助手没开就不去点播放打扰用户，只留一行提示
    if (!(await helperAlive(false))) {
      wrap.dataset.dfyVoiceState = 'hint';
      setVoiceOut(out, helperHint(), true);
      return;
    }
    wrap.dataset.dfyVoiceState = 'pending';
    btn.disabled = true;
    const t0 = Date.now();
    const stage = (t) => { btnLabel.textContent = t;
      setVoiceOut(out, t + ' ' + Math.round((Date.now() - t0) / 1000) + 's', true); };
    stage(helperModelReady ? '排队抓音频…' : '模型预热中…');
    const timer = setInterval(() => stage(btnLabel.textContent.replace(/…$/, '…')), 1000);
    const done = () => clearInterval(timer);
    let blob = null;
    try { // 抓音频串行，避免多条同时点播放互相干扰
      const grab = grabQueue.then(() => { stage('抓音频中…'); return grabAudioBlob(row, playBtn); });
      grabQueue = grab.catch(() => {});
      blob = await grab;
    } catch (e) { blob = null; }
    if (!blob) {
      done();
      wrap.dataset.dfyVoiceState = 'failed';
      setVoiceOut(out, '没抓到音频，先点播放听一遍再点「译语音」', true);
      btn.disabled = false; btnLabel.textContent = '译语音';
      return;
    }
    try {
      // v5.6.6：缓存键只认音频哈希——同一音频隔天/转发命中旧转写旧译文，
      // 措辞不变；哈希不同绝不串话（v5.6.5 防串话靠哈希本身，不靠消息ID）
      const sha = await voiceKey(blob);
      const key = sha ? 'sha:' + sha : null;
      await Promise.race([dfyVoiceCacheReady,
        new Promise((r) => setTimeout(r, 1500))]); // 长久缓存读回再查
      let hit = key ? voiceCache.get(key) : null;
      if (force && hit) {
        // 重译：清锁定译文（转写保留，不重新抓音频转写），重走翻译管线
        const ctx0 = dfyContextForRow(row, hit.text || '');
        const tk = dfyCacheKeyOf(hit.text || '', hit.lang || 'auto', 'zh-CN', true, ctx0);
        cache.delete(tk); dfySessionCache.delete(tk); dfyUpgradeState.delete(tk);
        hit = { ...hit, zh: null };
        if (key) { voiceCache.set(key, hit); saveVoiceCache(); }
        persistCache();
      }
      // v5.6.7：转写可缓存；译文回译未过（未锁定）或听不清时 zh 不落长久缓存，
      // 下次打开用缓存转写+当时上下文重译，不重新转写。
      if (!hit || !hit.zh) {
        let fixed; let lang; let uncertain;
        if (hit && hit.text) {
          fixed = hit.text;
          lang = hit.lang || (outLang === 'zh-CN' ? 'zh' : outLang);
          uncertain = !!hit.uncertain;
        } else {
          stage('排队转写…');
          await acquireSlot();
          stage('转写中…');
          let data;
          const hint = outLang === 'zh-CN' ? 'zh' : outLang; // 按所选语种直转，省自动识别（慢一倍）
          try { data = await helperRequest('transcribe', blob, false, hint); } finally { releaseSlot(); }
          if (!data.text) throw new Error('empty transcript');
          fixed = fixAsrText(data.text, data.lang || hint);
          lang = data.lang || hint;
          uncertain = !!data.uncertain ||
            (typeof data.confidence === 'number' && data.confidence < -0.85);
          if (key) {
            voiceCache.set(key, { text: fixed, zh: null, uncertain, lang });
            saveVoiceCache();
          }
        }
        stage('翻译中…');
        const meta = await translateWithMeta(fixed, lang, 'zh-CN', {
          voice: true, inbound: true, uncertain,
          context: dfyContextForRow(row, fixed),
        });
        const lockedZh = (meta.locked && !uncertain) ? meta.text : null;
        hit = { text: fixed, zh: lockedZh, displayZh: meta.text, uncertain, lang };
        if (key) {
          voiceCache.set(key, { text: fixed, zh: lockedZh, uncertain, lang });
          saveVoiceCache();
        }
      }
      done();
      // v5.6.9 语音只显示最终译文，不显示原文行；听不清只句末加？
      let shownZh = dfyDisplayZh(hit.displayZh || hit.zh);
      if (hit.uncertain && shownZh && !/[？?]$/.test(shownZh)) {
        shownZh = shownZh.replace(/[。.]$/, '') + '？';
      }
      setVoiceOut(out, shownZh, false);
      wrap.dataset.dfyVoiceState = 'done';
      btnLabel.textContent = '译语音 ✓'; btn.disabled = false;
    } catch (e) {
      done();
      helperOk = false; helperCheckedAt = Date.now();
      wrap.dataset.dfyVoiceState = 'hint';
      helperError = classifyHelperError(e); console.warn('[dfy] transcribe failed:', helperError, e);
      setVoiceOut(out, '转写失败（' + helperError + '），助手就绪后自动重试', true);
      showDownloadFallback(out, blob);
      btn.disabled = false; btnLabel.textContent = '译语音';
    }
  }
  function queueAutoVoice(entry) {
    const wrap = entry.row.querySelector('.dfy-voice-wrap');
    if (!wrap || ['pending', 'done', 'failed'].includes(wrap.dataset.dfyVoiceState)) return;
    if (wrap.dataset.dfyVoiceState === 'hint' && helperOk !== true) return;
    transcribeVoice(entry, true).catch(() => {}); // 并行由转写槽位(3)限流
  }
  function addVoiceButton(row, playBtn) {
    if (!row || (row.closest && row.closest('header,footer'))) return;
    if (row.querySelector('.dfy-voice-wrap')) return;
    ensureStyle();
    const wrap = document.createElement('div');
    wrap.className = 'dfy-voice-wrap';
    const btn = document.createElement('button');
    btn.className = 'dfy-voice-btn';
    btn.innerHTML = DFY_ICON_SPEAKER;
    const btnLabel = document.createElement('span');
    btnLabel.textContent = '译语音';
    btn.appendChild(btnLabel);
    const out = document.createElement('div');
    out.className = 'dfy-voice-out';
    out.onclick = () => wrap.classList.toggle('dfy-show-redo'); // 触屏点译文出重译
    const entry = { row, btn, label: btnLabel, out, playBtn };
    btn.onclick = () => {
      const w = row.querySelector('.dfy-voice-wrap');
      if (w && w.dataset.dfyVoiceState !== 'pending' && w.dataset.dfyVoiceState !== 'done') {
        delete w.dataset.dfyVoiceState; // 手动点：强制重试（含 failed/hint）
      }
      helperAlive(true).then(() => transcribeVoice(entry, false));
    };
    const redo = document.createElement('button');
    redo.type = 'button';
    redo.className = 'dfy-retranslate';
    redo.textContent = '重译';
    redo.title = '清掉这条语音的锁定译文，重新翻译';
    redo.onclick = () => {
      const w = row.querySelector('.dfy-voice-wrap');
      if (w) delete w.dataset.dfyVoiceState;
      helperAlive(true).then(() => transcribeVoice(entry, false, true));
    };
    wrap.append(btn, redo, out);
    const bubble = row.querySelector('.copyable-text') || row.firstElementChild || row;
    (bubble.parentElement && bubble !== row ? bubble.parentElement : row).appendChild(wrap);
    voiceEntries.add(entry);
    // 助手开着就自动译；没开先一行提示并后台复查（helperAlive 内部节流）
    helperAlive(false).then((ok) => {
      if (ok) queueAutoVoice(entry);
      else if (!wrap.dataset.dfyVoiceState) {
        wrap.dataset.dfyVoiceState = 'hint';
        setVoiceOut(out, helperHint(), true);
      }
    });
  }
  function scanVoice() {
    const root = mainRoot();
    const seen = new Set();
    const consider = (el) => {
      if (el.closest && el.closest('header,footer')) return; // 输入框麦克风不是语音气泡
      const row = rowOf(el);
      if (!row) return; // 只认真正的消息行，不再爬父级误挂
      if (row && !seen.has(row)) { seen.add(row); addVoiceButton(row, el.tagName === 'BUTTON' ? el : findPlayBtn(row)); }
    };
    root.querySelectorAll('button[aria-label], [role="button"][aria-label]').forEach((b) => {
      if (VOICE_LABEL.test(b.getAttribute('aria-label') || '')) consider(b);
    });
    root.querySelectorAll('[data-icon="audio-play"],[data-icon="ptt-play"]').forEach((ic) => {
      consider(ic.closest('button,[role="button"]') || ic);
    });
    root.querySelectorAll('[role="slider"][aria-label], input[type="range"][aria-label]').forEach((s) => {
      if (/语音|voice|голосов/i.test(s.getAttribute('aria-label') || '')) consider(s);
    });
    // 已有语音条目：助手开着就自动补译；没开则节流复查，开好后自动重试
    voiceEntries.forEach((e) => { if (!e.row.isConnected) voiceEntries.delete(e); });
    if (voiceEntries.size) {
      helperAlive(false).then((ok) => { if (ok) voiceEntries.forEach(queueAutoVoice); });
    }
  }
  function findPlayBtn(row) {
    const btns = row.querySelectorAll('button[aria-label]');
    for (const b of btns) if (VOICE_LABEL.test(b.getAttribute('aria-label') || '')) return b;
    return row.querySelector('button');
  }
  function climbToBubble(el) {
    let cur = el;
    for (let i = 0; i < 8 && cur && cur !== document.body; i++) {
      cur = cur.parentElement;
      if (cur && cur.querySelector && cur.querySelector('audio,canvas')) return cur;
    }
    return el.parentElement;
  }

  // ---------- 2) 中文输入 -> 俄文/英文 ----------
  function getComposer() {
    return document.querySelector(
      'footer div[contenteditable="true"][data-tab], footer div[contenteditable="true"], ' +
      '#main footer [role="textbox"], [role="textbox"][aria-label*="发送的消息"], ' +
      'div[contenteditable="true"][data-lexical-editor="true"]');
  }
  function getFooter() {
    const c = getComposer();
    return (c && c.closest('footer')) || document.querySelector('#main footer, footer');
  }
  const normCmp = (t) => (t || '').replace(/\u200b/g, '').replace(/\s+/g, ' ').trim();
  const composerText = (el) => normCmp(el.innerText || el.textContent || '');
  function selectAllIn(el) {
    el.focus();
    try { document.execCommand('selectAll', false, null); } catch (e) { /* ignore */ }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !el.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges(); sel.addRange(range);
    }
  }
  // WhatsApp 输入框是 Lexical 编辑器：直接改 textContent 会被它按内部状态还原
  // （v2.5 实测：提示“已译好”但中文原样还在）。必须走它认的输入通道，
  // 每种策略后回读校验，成功才算数；全失败返回 false，调用方如实报错。
  const dfySleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function clearComposer(el) {
    for (let i = 0; i < 4; i++) {
      if (!composerText(el)) return true;
      selectAllIn(el);
      try { document.execCommand('delete', false, null); } catch (e) {}
      await dfySleep(70);
      if (!composerText(el)) return true;
      selectAllIn(el);
      el.dispatchEvent(new InputEvent('beforeinput', {bubbles:true,cancelable:true,inputType:'deleteContentBackward',data:null}));
      await dfySleep(70);
    }
    return !composerText(el);
  }
  async function setComposerText(el, text) {
    const want = normCmp(text);
    if (composerText(el) === want) return true;
    const strategies = [
      () => document.execCommand('insertText', false, text),
      () => el.dispatchEvent(new InputEvent('beforeinput', {bubbles:true,cancelable:true,inputType:'insertText',data:text})),
      () => { const dt=new DataTransfer(); dt.setData('text/plain',text);
        el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt})); },
    ];
    for (const run of strategies) {
      if (!(await clearComposer(el))) return false; // 非空绝不插入，防重复拼接
      el.focus();
      try { run(); } catch (e) {}
      await dfySleep(140); // 等 Lexical 异步落字再校验，避免连插
      if (composerText(el) === want) return true;
      await clearComposer(el); // 不精确就全清，下一种策略从空框开始
    }
    return composerText(el) === want;
  }

  // ---------- 2b) 语音输入 v5.6.0：Groq Whisper 优先，浏览器识别回退 ----------
  // 纯函数（测试覆盖）：错误文案、文本拼接、录音格式选择
  function dfyVoiceErrorText(code) {
    const map = {
      'not-allowed': '麦克风权限被拒绝，请在地址栏左侧允许麦克风后重试；也可以继续打字',
      'service-not-allowed': '浏览器不允许语音识别，请检查麦克风权限；也可以继续打字',
      'audio-capture': '没找到麦克风，请检查设备后重试；也可以继续打字',
      'no-speech': '没听清，请靠近麦克风再说一次；也可以继续打字',
      'network': '语音识别网络失败，请检查网络/代理后重试；也可以继续打字',
      'language-not-supported': '当前浏览器不支持中文语音识别；也可以继续打字',
      'unsupported': '当前浏览器不支持语音输入，请用 Chrome；也可以继续打字',
      'no-key': '还没保存 Groq Key，浏览器识别也不可用；请在设置里填 Key 或继续打字',
      'too-short': '录音太短，请说完一句再松开；也可以继续打字',
      'aborted': '语音输入已取消，可以继续打字',
    };
    return map[code] || ('语音识别失败（' + (code || '未知') + '），请重试或继续打字');
  }
  function dfyVoiceJoin(base, add) {
    const b = String(base || '').trim(), a = String(add || '').trim();
    if (!b) return a;
    if (!a) return b;
    return /[\s，。！？；：、,.!?;:]$/.test(b) ? b + a : b + '，' + a;
  }
  function dfyPickRecorderMime(isSupported) {
    const cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', ''];
    for (const m of cands) { if (!m || isSupported(m)) return m; }
    return '';
  }
  const DFY_ICON_MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3.5"/></svg>';
  let dfyVoiceState = null; // {mode:'groq'|'web', stop(), btn, label, base, startedAt}
  function dfyVoicePaint(btn, label, state, text) {
    btn.classList.toggle('dfy-recording', state === 'recording');
    btn.disabled = state === 'busy';
    btn.setAttribute('aria-pressed', String(state === 'recording'));
    label.textContent = text;
  }
  async function dfyFillVoiceText(bar, base, text, via) {
    const el = getComposer();
    if (!el) { showToast(bar, '先打开一个聊天，识别文字：' + text, 8000); return false; }
    const merged = dfyVoiceJoin(base, text);
    if (await setComposerText(el, merged)) {
      showToast(bar, '已填入中文（' + via + '），点「中文→译文」译成' + outLangName() + '，检查后点发送', 6000);
      return true;
    }
    showToast(bar, '识别到「' + text + '」但没写进输入框，请重试或打字', 8000);
    return false;
  }
  function dfyBlobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || '').split(',')[1] || '');
      r.onerror = () => reject(new Error('read-failed'));
      r.readAsDataURL(blob);
    });
  }
  // 浏览器识别回退：无 Groq Key 或 Whisper 失败时用；失败明确提示、保留打字
  function dfyStartWebSpeech(bar, btn, label, base, reason) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { showToast(bar, dfyVoiceErrorText(reason === 'no-key' ? 'no-key' : 'unsupported'), 7000); return false; }
    let rec;
    try { rec = new SR(); } catch (e) { showToast(bar, dfyVoiceErrorText('unsupported'), 7000); return false; }
    rec.lang = 'zh-CN'; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
    let finalText = '', interim = '', ended = false;
    const state = { mode: 'web', btn, label, base, startedAt: Date.now(),
      stop: () => { try { rec.stop(); } catch (e) {} } };
    dfyVoiceState = state;
    dfyVoicePaint(btn, label, 'recording', '听写中…点停');
    showToast(bar, '正在听写（浏览器识别），说完点麦克风结束', 5000);
    rec.onresult = (ev) => {
      interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0] && ev.results[i][0].transcript || '';
        if (ev.results[i].isFinal) finalText += t; else interim += t;
      }
      label.textContent = interim ? ('…' + interim.slice(-10)) : '听写中…点停';
    };
    rec.onerror = (ev) => {
      if (ended) return; ended = true;
      if (dfyVoiceState === state) dfyVoiceState = null;
      dfyVoicePaint(btn, label, 'idle', '语音');
      if (!finalText.trim()) showToast(bar, dfyVoiceErrorText(ev && ev.error), 7000);
      else dfyFillVoiceText(bar, base, finalText, '浏览器识别');
    };
    rec.onend = () => {
      if (ended) return; ended = true;
      if (dfyVoiceState === state) dfyVoiceState = null;
      dfyVoicePaint(btn, label, 'idle', '语音');
      const text = (finalText || interim).trim();
      if (text) dfyFillVoiceText(bar, base, text, '浏览器识别');
      else showToast(bar, dfyVoiceErrorText('no-speech'), 6000);
    };
    try { rec.start(); } catch (e) {
      dfyVoiceState = null; dfyVoicePaint(btn, label, 'idle', '语音');
      showToast(bar, dfyVoiceErrorText('unsupported'), 7000); return false;
    }
    return true;
  }
  // Groq Whisper 主路：录音 -> background 用本机已存 Key 转写（Key 不进 content）
  async function dfyStartGroqVoice(bar, btn, label, base) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      return dfyStartWebSpeech(bar, btn, label, base, 'unsupported');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      const name = e && e.name || '';
      showToast(bar, dfyVoiceErrorText(name === 'NotFoundError' ? 'audio-capture' : 'not-allowed'), 7000);
      return false;
    }
    const mime = dfyPickRecorderMime((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } });
    let recorder;
    try { recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
    catch (e) { stream.getTracks().forEach((t) => t.stop()); return dfyStartWebSpeech(bar, btn, label, base, 'unsupported'); }
    const chunks = [];
    recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    const state = { mode: 'groq', btn, label, base, startedAt: Date.now(),
      stop: () => { try { if (recorder.state !== 'inactive') recorder.stop(); } catch (e) {} } };
    dfyVoiceState = state;
    dfyVoicePaint(btn, label, 'recording', '录音中…点停');
    showToast(bar, '正在录音（Groq Whisper 大模型转写），说完点麦克风结束', 5000);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (dfyVoiceState === state) dfyVoiceState = null;
      const durMs = Date.now() - state.startedAt;
      const blob = new Blob(chunks, { type: recorder.mimeType || mime || 'audio/webm' });
      if (durMs < 500 || blob.size < 1200) {
        dfyVoicePaint(btn, label, 'idle', '语音');
        showToast(bar, dfyVoiceErrorText('too-short'), 6000); return;
      }
      dfyVoicePaint(btn, label, 'busy', '转写中…');
      try {
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) throw new Error('no-key');
        const audioBase64 = await dfyBlobToBase64(blob);
        const r = await chrome.runtime.sendMessage({
          type: 'dfy-groq-transcribe', audioBase64,
          contentType: blob.type || 'audio/webm',
        });
        dfyVoicePaint(btn, label, 'idle', '语音');
        if (r && r.ok && r.text) { await dfyFillVoiceText(bar, base, r.text, 'Groq Whisper'); return; }
        const why = (r && r.error) || 'whisper-failed';
        showToast(bar, why === 'no-key' ? '还没保存 Groq Key，改用浏览器识别，请再说一次'
          : 'Groq 转写失败（' + why + '），改用浏览器识别，请再说一次', 7000);
        dfyStartWebSpeech(bar, btn, label, base, why);
      } catch (e) {
        dfyVoicePaint(btn, label, 'idle', '语音');
        showToast(bar, 'Groq 转写失败，改用浏览器识别，请再说一次', 7000);
        dfyStartWebSpeech(bar, btn, label, base, 'whisper-failed');
      }
    };
    try { recorder.start(250); } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      dfyVoiceState = null; dfyVoicePaint(btn, label, 'idle', '语音');
      return dfyStartWebSpeech(bar, btn, label, base, 'unsupported');
    }
    return true;
  }
  let toastTimer = null;
  function showToast(bar, msg, ms) {
    let toast = document.getElementById('dfy-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'dfy-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    const r = bar.getBoundingClientRect();
    toast.style.left = Math.round(Math.max(6, Math.min(r.left, window.innerWidth - 240))) + 'px';
    if (r.top < 70) { // 球/工具栏靠上：toast 改显示在下方，不出屏幕
      toast.style.top = Math.round(r.bottom + 6) + 'px';
      toast.style.bottom = 'auto';
    } else {
      toast.style.top = 'auto';
      toast.style.bottom = Math.round(window.innerHeight - r.top + 6) + 'px';
    }
    toast.classList.add('dfy-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('dfy-show'), ms || 3000);
  }
  // ---------- v5.6.3 悬浮球拖动（最小化状态） ----------
  // 收起=球，可拖动并记住位置（chrome.storage.local，油猴版 localStorage
  // 兜底）；展开=工具栏回固定默认位置（输入框上方），不跟随球；
  // 再收起回到球拖到的位置。没拖过球就在默认位置。
  const DFY_BALL_POS_KEY = 'dfyBallPosV1';
  const DFY_BALL_DRAG_THRESHOLD = 5; // 移动超过 5px 才算拖动，短按仍是点击展开
  let dfyBallPos = null;             // {x,y} 球左上角的视口坐标，null=没拖过用默认位
  let dfyBallPosLoaded = false;
  let dfySuppressBallClickUntil = 0; // 拖动松手后吞掉随之而来的 click，防误触展开
  function dfyClampBallPos(pos, vw, vh, w, h) {
    const maxX = Math.max(4, vw - w - 4);
    const maxY = Math.max(4, vh - h - 4);
    return {
      x: Math.round(Math.max(4, Math.min(Number(pos && pos.x) || 0, maxX))),
      y: Math.round(Math.max(4, Math.min(Number(pos && pos.y) || 0, maxY))),
    };
  }
  function dfyBallDragMoved(dx, dy) {
    return Math.hypot(dx, dy) > DFY_BALL_DRAG_THRESHOLD;
  }
  function dfySaveBallPos() {
    if (!dfyBallPos) return;
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [DFY_BALL_POS_KEY]: dfyBallPos });
        return;
      }
    } catch (e) { /* 走 localStorage */ }
    try { localStorage.setItem(DFY_BALL_POS_KEY, JSON.stringify(dfyBallPos)); } catch (e) {}
  }
  function dfyLoadBallPos(done) {
    if (dfyBallPosLoaded) { if (done) done(); return; }
    dfyBallPosLoaded = true;
    const apply = (v) => {
      if (v && isFinite(v.x) && isFinite(v.y)) dfyBallPos = { x: +v.x, y: +v.y };
      if (done) done();
    };
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(DFY_BALL_POS_KEY, (r) => apply(r && r[DFY_BALL_POS_KEY]));
        return;
      }
    } catch (e) { /* 走 localStorage */ }
    try { apply(JSON.parse(localStorage.getItem(DFY_BALL_POS_KEY) || 'null')); }
    catch (e) { apply(null); }
  }
  // 面板贴着工具栏：上方放得下就开在上方，球靠上就改开在下方；左右夹回屏幕内
  function dfyPositionPanelNearBar(panel, bar) {
    const r = bar.getBoundingClientRect();
    const pw = panel.offsetWidth || 320;
    const ph = panel.offsetHeight || 0;
    panel.style.left = Math.round(Math.max(6, Math.min(r.left, window.innerWidth - pw - 6))) + 'px';
    if (ph && r.top - ph - 8 < 6 && r.bottom + 8 + ph <= window.innerHeight - 4) {
      panel.style.top = Math.round(r.bottom + 8) + 'px';
      panel.style.bottom = 'auto';
    } else {
      panel.style.top = 'auto';
      panel.style.bottom = Math.round(window.innerHeight - r.top + 8) + 'px';
    }
    panel.dataset.dfyTheme = bar.dataset.dfyTheme || 'dark';
  }
  function positionToolbar(bar) {
    if (bar.classList.contains('dfy-dragging')) return; // 拖动中不抢位置
    const footer = getFooter();
    if (!footer) { bar.style.display = 'none'; togglePhrasePanel(bar, false); togglePiPanel(bar, false); toggleCustomerPanel(bar, false); return; }
    const r = footer.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > window.innerHeight) { bar.style.display = 'none'; return; }
    const theme = themeOf(footer);
    if (bar.dataset.dfyTheme !== theme) bar.dataset.dfyTheme = theme;
    if (bar.style.width) bar.style.width = '';
    if (bar.style.display !== 'flex') bar.style.display = 'flex';
    if (dfyBallPos && bar.classList.contains('dfy-collapsed')) {
      // 收起成球：球在拖到的位置；窗口变小出界时夹回可见区并更新记忆。
      // 展开不走这里——回下面固定默认位置（输入框上方），不跟随球。
      const maxWidth = Math.round(Math.max(280, Math.min(window.innerWidth - 16, 860))) + 'px';
      if (bar.style.maxWidth !== maxWidth) bar.style.maxWidth = maxWidth;
      const clampedBall = dfyClampBallPos(dfyBallPos, window.innerWidth, window.innerHeight,
        bar.offsetWidth || 40, bar.offsetHeight || 40);
      if (clampedBall.x !== dfyBallPos.x || clampedBall.y !== dfyBallPos.y) {
        dfyBallPos = clampedBall;
        dfySaveBallPos();
      }
      bar.style.left = dfyBallPos.x + 'px';
      bar.style.top = dfyBallPos.y + 'px';
      bar.style.bottom = 'auto';
      bar.classList.remove('dfy-open-down');
    } else {
      const maxW = Math.max(280, Math.min(r.width - 16, window.innerWidth - 16, 860));
      const leftPx = Math.max(8, Math.min(r.left + 8, window.innerWidth - maxW - 8));
      const left = Math.round(leftPx) + 'px'; // 左对齐且不超聊天区/窗口，滑杆旋钮和收起按钮不被裁
      const bottom = Math.round(window.innerHeight - r.top + 4) + 'px';
      if (bar.style.left !== left) bar.style.left = left;
      const maxWidth = Math.round(maxW) + 'px';
      if (bar.style.maxWidth !== maxWidth) bar.style.maxWidth = maxWidth;
      if (bar.style.top) bar.style.top = '';
      if (bar.style.bottom !== bottom) bar.style.bottom = bottom;
      bar.classList.remove('dfy-open-down');
    }
    refreshGlass();
    positionPhrasePanel();
    positionPiPanel();
    positionCustomerPanel();
  }
  // 悬浮球拖动+点按展开：pointer events 统一鼠标/触摸/笔，只在收起（球）
  // 状态生效。v5.6.3 关键修复：绝不在 bar 外框上 setPointerCapture——真机
  // Chrome 会把 pointerup/click 的 target 改到捕获元素，球按钮的 onclick
  // 永远收不到，球就打不开（jsdom 无此行为，旧测试测不出来）。改用 window
  // 监听 move/up 跟踪拖动；短按松手直接调 onTap 展开，不依赖 click；
  // 随后的 click 吞掉，防按钮 onclick 二次切换又收起。
  function attachBallDrag(bar, onTap) {
    let drag = null;
    const onMove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && !dfyBallDragMoved(dx, dy)) return; // 还没超阈值，按点击算
      if (!drag.moved) { drag.moved = true; bar.classList.add('dfy-dragging'); }
      dfyBallPos = dfyClampBallPos(
        { x: drag.origX + dx, y: drag.origY + dy },
        window.innerWidth, window.innerHeight, drag.w, drag.h);
      bar.style.left = dfyBallPos.x + 'px';
      bar.style.top = dfyBallPos.y + 'px';
      bar.style.bottom = 'auto';
      if (e.cancelable) e.preventDefault();
    };
    const finish = (e, cancelled) => {
      if (!drag || e.pointerId !== drag.id) return;
      const wasDrag = drag.moved;
      drag = null;
      bar.classList.remove('dfy-dragging');
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onCancel, true);
      // 松手后的 click 一律吞掉：拖动防误触；短按已在下面展开，防 onclick
      // 二次切换把刚展开的工具栏又收起。
      dfySuppressBallClickUntil = Date.now() + 400;
      if (wasDrag) {
        dfySaveBallPos();
        positionToolbar(bar);
      } else if (!cancelled && onTap) {
        onTap(); // 短按必展开：不依赖 click 是否到达按钮
      }
    };
    const onUp = (e) => finish(e, false);
    const onCancel = (e) => finish(e, true);
    bar.addEventListener('pointerdown', (e) => {
      if (!bar.classList.contains('dfy-collapsed')) return;
      if (e.button !== undefined && e.button > 0) return; // 只认主键/触摸
      if (drag) return;
      const r = bar.getBoundingClientRect();
      drag = {
        id: e.pointerId, startX: e.clientX, startY: e.clientY,
        origX: r.left, origY: r.top, w: r.width || 40, h: r.height || 40,
        moved: false,
      };
      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onCancel, true);
    });
    // 抑制窗口内的 click 在捕获阶段吞掉（展开后 bar 已非收起态，也要吞，
    // 否则按钮 onclick 会把工具栏又切回收起）
    bar.addEventListener('click', (e) => {
      if (Date.now() < dfySuppressBallClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  // ---------- 4) 常用话术库 v3.3 ----------
  // 预置门外贸话术（中文，不含具体价格）；用户可自己增删改，
  // 存 chrome.storage.local（油猴版 localStorage 兜底），刷新不丢。
  const DFY_DEFAULT_PHRASES = [
    { title: '打招呼', body: '您好！我是中国钢质入户门工厂的，我们生产防盗入户门，工厂直供。' },
    { title: '发目录', body: '我把我们的产品目录发给您，您先看看款式，有喜欢的告诉我型号。' },
    { title: '问数量', body: '请问您大概需要多少樘？是批发经销还是自己零售？' },
    { title: '报价说明', body: '价格按樘算，是工厂出厂价。您告诉我型号、尺寸和数量，我马上给您算准确价格。' },
    { title: '批发/OEM', body: '我们做批发和 OEM 定制，可以按您的要求改尺寸、颜色和锁具。' },
    { title: '定制尺寸', body: '尺寸可以定制，您把门洞的宽和高发给我，我确认能不能做。' },
    { title: '交货期', body: '一般生产周期在确认订单后开始算，具体天数我确认数量后告诉您。' },
    { title: '首单优惠', body: '第一次合作有优惠，可以先少量订一批试试，卖得好再加量。' },
    { title: '付款方式', body: '付款方式我们可以商量，一般是先付定金，生产好发货前付尾款。' },
    { title: '发货物流', body: '我们可以帮您安排发货到您的城市，运费我帮您询价后告诉您。' },
    { title: '锁具说明', body: '我们的门配土耳其锁具，厚钢板，木纹饰面，质量可靠。' },
    { title: '跟进客户', body: '您好，目录看过了吗？有看中的款式吗？我可以给您算个优惠价。' },
    { title: '催确认', body: '您考虑得怎么样了？现在下单生产排期比较快，晚了可能要排队。' },
    { title: '感谢', body: '谢谢您的信任，有任何问题随时联系我。' },
  ];
  let dfyPhrases = null; // null=未加载
  const dfyPhraseStore = {
    load() {
      return new Promise((resolve) => {
        try {
          if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get('dfyPhrasesV1', (r) => {
              resolve(r && Array.isArray(r.dfyPhrasesV1) ? r.dfyPhrasesV1 : null);
            });
            return;
          }
        } catch (e) { /* 走 localStorage */ }
        try {
          const raw = localStorage.getItem('dfyPhrasesV1');
          resolve(raw ? JSON.parse(raw) : null);
        } catch (e) { resolve(null); }
      });
    },
    save(list) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ dfyPhrasesV1: list });
          return;
        }
      } catch (e) { /* 走 localStorage */ }
      try { localStorage.setItem('dfyPhrasesV1', JSON.stringify(list)); } catch (e) { /* ignore */ }
    },
  };
  async function ensurePhrases() {
    if (dfyPhrases) return dfyPhrases;
    const saved = await dfyPhraseStore.load();
    dfyPhrases = (saved && saved.length)
      ? saved.filter((x) => x && x.title && x.body)
      : DFY_DEFAULT_PHRASES.map((x) => ({ ...x }));
    if (!saved) dfyPhraseStore.save(dfyPhrases);
    return dfyPhrases;
  }
  function positionPhrasePanel() {
    const panel = document.getElementById('dfy-phrases');
    const bar = document.getElementById('dfy-toolbar');
    if (!panel || !bar || !panel.classList.contains('dfy-show')) return;
    dfyPositionPanelNearBar(panel, bar);
    refreshGlass();
  }
  async function usePhrase(bar, phrase, asChinese) {
    const el = getComposer();
    if (!el) { showToast(bar, '先打开一个聊天'); return; }
    let text = phrase.body;
    if (!asChinese && isChinese(text)) {
      showToast(bar, '话术翻译中…');
      try { text = await translate(text, 'zh-CN', outLang); }
      catch (e) { showToast(bar, '话术翻译失败，未填入'); return; }
    }
    if (await setComposerText(el, text)) {
      showToast(bar, asChinese ? '已填入中文，检查后点发送'
        : '已填入' + outLangName() + '话术，检查后点发送');
      togglePhrasePanel(bar, false);
      el.focus();
    } else {
      showToast(bar, '没写进输入框，请重试');
    }
  }
  function renderPhraseList(bar) {
    const listEl = document.querySelector('#dfy-phrases .dfy-p-list');
    const q = (document.querySelector('#dfy-phrases .dfy-p-search') || {}).value || '';
    if (!listEl || !dfyPhrases) return;
    listEl.textContent = '';
    const items = dfyPhrases
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => !q || p.title.includes(q) || p.body.includes(q));
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'dfy-p-empty';
      empty.textContent = q ? '没有匹配的话术' : '还没有话术，点右上角「＋新增」添加';
      listEl.appendChild(empty);
      return;
    }
    for (const { p, i } of items) {
      const item = document.createElement('div');
      item.className = 'dfy-p-item';
      item.title = '点击填入输入框（自动译成' + outLangName() + '）';
      const main = document.createElement('div'); main.className = 'dfy-p-main';
      const name = document.createElement('div'); name.className = 'dfy-p-name'; name.textContent = p.title;
      const body = document.createElement('div'); body.className = 'dfy-p-body'; body.textContent = p.body;
      main.append(name, body);
      const acts = document.createElement('div'); acts.className = 'dfy-p-acts';
      const mkBtn = (label, cls, fn) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = label; if (cls) b.className = cls;
        b.onclick = (ev) => { ev.stopPropagation(); fn(); };
        return b;
      };
      acts.append(
        mkBtn('中文', '', () => usePhrase(bar, p, true)),
        mkBtn('编辑', '', () => openPhraseForm(bar, i)),
        mkBtn('删除', 'dfy-p-del', () => {
          if (!confirm('删除话术「' + p.title + '」？')) return;
          dfyPhrases.splice(i, 1);
          dfyPhraseStore.save(dfyPhrases);
          renderPhraseList(bar);
          showToast(bar, '已删除');
        }),
      );
      item.onclick = () => usePhrase(bar, p, false);
      item.append(main, acts);
      listEl.appendChild(item);
    }
  }
  function openPhraseForm(bar, index) {
    const form = document.querySelector('#dfy-phrases .dfy-p-form');
    if (!form) return;
    form.dataset.dfyEditIndex = index === null || index === undefined ? '' : String(index);
    form.querySelector('.dfy-p-f-title').value = index != null && dfyPhrases[index] ? dfyPhrases[index].title : '';
    form.querySelector('.dfy-p-f-body').value = index != null && dfyPhrases[index] ? dfyPhrases[index].body : '';
    form.classList.add('dfy-show');
    form.querySelector('.dfy-p-f-title').focus();
  }
  function ensurePhrasePanel(bar) {
    let panel = document.getElementById('dfy-phrases');
    if (panel) return panel;
    ensureStyle();
    panel = document.createElement('div');
    panel.id = 'dfy-phrases';
    const head = document.createElement('div'); head.className = 'dfy-p-head';
    const title = document.createElement('span'); title.className = 'dfy-p-title'; title.textContent = '常用话术';
    const search = document.createElement('input');
    search.className = 'dfy-p-search'; search.placeholder = '搜索话术…';
    search.oninput = () => renderPhraseList(bar);
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'dfy-p-add'; add.textContent = '＋新增';
    add.onclick = () => openPhraseForm(bar, null);
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'dfy-p-close'; close.textContent = '✕';
    close.title = '关闭话术面板（也可点面板外或按 Esc）';
    close.setAttribute('aria-label', '关闭话术面板');
    close.onclick = (ev) => { ev.stopPropagation(); togglePhrasePanel(bar, false); };
    head.append(title, search, add, close);
    const hint = document.createElement('div'); hint.className = 'dfy-p-hint';
    hint.textContent = '点一条自动译成所选语种填入输入框；点「中文」原样填入；✕/点面板外/Esc 关闭';
    const list = document.createElement('div'); list.className = 'dfy-p-list';
    const form = document.createElement('div'); form.className = 'dfy-p-form';
    const fTitle = document.createElement('input');
    fTitle.className = 'dfy-p-f-title'; fTitle.placeholder = '话术标题，如：报价';
    const fBody = document.createElement('textarea');
    fBody.className = 'dfy-p-f-body'; fBody.rows = 3; fBody.placeholder = '话术内容（中文，发送时自动翻译）';
    const btns = document.createElement('div'); btns.className = 'dfy-p-form-btns';
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'dfy-p-cancel'; cancel.textContent = '取消';
    cancel.onclick = () => form.classList.remove('dfy-show');
    const save = document.createElement('button');
    save.type = 'button'; save.className = 'dfy-p-save'; save.textContent = '保存';
    save.onclick = async () => {
      const t = fTitle.value.trim(), b = fBody.value.trim();
      if (!t || !b) { showToast(bar, '标题和内容都要填'); return; }
      await ensurePhrases();
      const idx = form.dataset.dfyEditIndex;
      if (idx !== '' && dfyPhrases[+idx]) dfyPhrases[+idx] = { title: t, body: b };
      else dfyPhrases.unshift({ title: t, body: b });
      dfyPhraseStore.save(dfyPhrases);
      form.classList.remove('dfy-show');
      renderPhraseList(bar);
      showToast(bar, '话术已保存');
    };
    btns.append(cancel, save);
    form.append(fTitle, fBody, btns);
    panel.append(head, hint, list, form);
    document.body.appendChild(panel);
    if (!panel.dataset.dfyCloseBound) {
      panel.dataset.dfyCloseBound = '1';
      // 点面板外关闭（「话术」按钮本身除外，它负责开关切换，避免刚开就被关）
      const onPhraseDown = (ev) => {
        if (!dfyAlive() || !panel.classList.contains('dfy-show')) return;
        const t = ev.target;
        if (t && t.closest && (t.closest('#dfy-phrases') || t.closest('.dfy-phrase-btn'))) return;
        togglePhrasePanel(bar, false);
      };
      document.addEventListener('pointerdown', onPhraseDown, true);
      // Esc 关闭（捕获阶段并阻止冒泡，避免 WhatsApp 把 Esc 当关聊天）
      const onPhraseKey = (ev) => {
        if (!dfyAlive() || ev.key !== 'Escape' || !panel.classList.contains('dfy-show')) return;
        ev.preventDefault(); ev.stopPropagation();
        togglePhrasePanel(bar, false);
      };
      document.addEventListener('keydown', onPhraseKey, true);
      dfyOnDispose(() => {
        document.removeEventListener('pointerdown', onPhraseDown, true);
        document.removeEventListener('keydown', onPhraseKey, true);
      });
    }
    return panel;
  }
  async function togglePhrasePanel(bar, force) {
    const panel = ensurePhrasePanel(bar);
    const show = force !== undefined ? force : !panel.classList.contains('dfy-show');
    panel.classList.toggle('dfy-show', show);
    const btn = bar.querySelector('.dfy-phrase-btn');
    if (btn) btn.classList.toggle('dfy-open', show);
    if (show) {
      toggleCustomerPanel(bar, false);
      const piPanel = document.getElementById('dfy-pi');
      if (piPanel) piPanel.classList.remove('dfy-show');
      const piBtn = bar.querySelector('.dfy-pi-btn');
      if (piBtn) piBtn.classList.remove('dfy-open');
      await ensurePhrases();
      renderPhraseList(bar);
      positionPhrasePanel();
      refreshGlass();
    }
  }

  // ---------- 5) 自动 PI（形式发票）v3.7 ----------
  // 表单填卖家/买家/产品（可多行，含产品图）/运费/付款/交期/银行，自动算总价，
  // 一键生成 PI PDF（生成语言可选英文/俄文/英俄/中英/中俄，画布渲染后嵌入 PDF，
  // 俄文/中文不乱码，无外部库），也可打印另存 PDF，或把对应语言摘要填入 WhatsApp
  // 输入框。卖家/银行/付款/交期/生成语言偏好
  // 作为模板、历史 PI（含产品图）存 chrome.storage.local（油猴版 localStorage）。
  // 银行信息不预填、不编造：默认空白，由用户自己填写后本地保存。
  const dfyStore = {
    load(key) {
      return new Promise((resolve) => {
        try {
          if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            chrome.storage.local.get(key, (r) => resolve(r ? r[key] : null));
            return;
          }
        } catch (e) { /* 走 localStorage */ }
        try { const raw = localStorage.getItem(key); resolve(raw ? JSON.parse(raw) : null); }
        catch (e) { resolve(null); }
      });
    },
    save(key, val) {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          chrome.storage.local.set({ [key]: val });
          return;
        }
      } catch (e) { /* 走 localStorage */ }
      try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 配额满时忽略 */ }
    },
  };
  let dfyPiSettings = null; // {sellerCompany,...,bank...,payment,delivery,lang,summaryLang,stampImage,stampEnabled,seqDate,seq}
  let dfyPiHistory = null;  // [{id,piNo,date,buyerCompany,total,data}]（data 不含章图，只记 stampEnabled）
  let piStampEnabled = true; // 当前 PI 是否盖章（模板偏好，历史 PI 可覆盖）
  let piSignatureEnabled = true; // 当前 PI 是否带卖家签字
  const piToday = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  const piNextNo = () => {
    const today = piToday().replace(/-/g, '');
    const seq = (dfyPiSettings && dfyPiSettings.seqDate === today ? (+dfyPiSettings.seq || 0) : 0) + 1;
    return 'PI-' + today + '-' + String(seq).padStart(3, '0');
  };
  async function ensurePiData() {
    if (!dfyPiSettings) {
      dfyPiSettings = migrateContactFields((await dfyStore.load('dfyPiSettingsV1')) || {}, 'seller');
      if (typeof dfyPiSettings.stampImage !== 'string') dfyPiSettings.stampImage = '';
      if (typeof dfyPiSettings.stampEnabled === 'boolean') piStampEnabled = dfyPiSettings.stampEnabled;
      if (typeof dfyPiSettings.signatureImage !== 'string') dfyPiSettings.signatureImage = '';
      if (typeof dfyPiSettings.signatureEnabled === 'boolean') piSignatureEnabled = dfyPiSettings.signatureEnabled;
    }
    if (!dfyPiHistory) {
      const h = await dfyStore.load('dfyPiHistoryV1');
      dfyPiHistory = Array.isArray(h) ? h : [];
      dfyPiHistory.forEach((entry) => { if (entry && entry.data) migratePiContacts(entry.data); });
    }
  }
  const piMoney = (n) => 'USD ' + (Math.round((+n || 0) * 100) / 100)
    .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const piNum = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
  function piTotals(d) {
    const goods = (d.items || []).reduce((s, it) => s + piNum(it.qty) * piNum(it.price), 0);
    const freight = piNum(d.freight);
    return { goods, freight, total: goods + freight };
  }
  // v3.7：PI 生成语言。en 英文 / ru 俄文 / en-ru 英俄（默认）/ zh-en 中英 / zh-ru 中俄。
  // 标签按所选语言拼接（双语用 · 连接）；摘要语言：含俄文->俄文，纯英文->英文，中英->中文。
  // v5.0.7 扩语种：纯语种 + 英文双语（en-uz 等）；摘要全单语种可选
  const PI_EXTRA_LANGS = [['uz', '乌兹别克文', "O'zbek"], ['kk', '哈萨克文', 'Қазақша'],
    ['ky', '吉尔吉斯文', 'Кыргызча'], ['tj', '塔吉克文', 'Тоҷикӣ'], ['tr', '土耳其文', 'Türkçe'],
    ['az', '阿塞拜疆文', 'Azərbaycan'], ['ar', '阿拉伯文', 'العربية'], ['fa', '波斯文', 'فارسی'],
    ['ur', '乌尔都文', 'اردو'], ['es', '西班牙文', 'Español'], ['pt', '葡萄牙文', 'Português'],
    ['fr', '法文', 'Français'], ['de', '德文', 'Deutsch']];
  const PI_SINGLE_LANGS = ['en', 'ru', 'zh'].concat(PI_EXTRA_LANGS.map(([c]) => c));
  const PI_LANG_NAMES = { en: '英文', ru: '俄文', zh: '中文' };
  PI_EXTRA_LANGS.forEach(([c, zh]) => { PI_LANG_NAMES[c] = zh; });
  const PI_LANGS = { en: ['en'], ru: ['ru'], zh: ['zh'], 'en-ru': ['en', 'ru'], 'zh-en': ['zh', 'en'], 'zh-ru': ['zh', 'ru'] };
  PI_EXTRA_LANGS.forEach(([c]) => { PI_LANGS[c] = [c]; PI_LANGS['en-' + c] = ['en', c]; });
  const PI_LABELS = {
    en: { title: 'PROFORMA INVOICE', piNo: 'PI No.', date: 'Date', seller: 'Seller', buyer: 'Buyer',
      product: 'Product', size: 'Size', qty: 'Qty', unitPrice: 'Unit Price', amount: 'Amount',
      goods: 'Goods', freight: 'Freight', total: 'Total', terms: 'Terms', payment: 'Payment',
      delivery: 'Delivery', notes: 'Notes', bankDetails: 'Bank Details', beneficiary: 'Beneficiary',
      bank: 'Bank', account: 'Account No.', tel: 'Tel', address: 'Address', country: 'Country',
      sellerSig: 'Seller signature', buyerSig: 'Buyer signature' },
    ru: { title: 'ПРОФОРМА-ИНВОЙС', piNo: 'Номер PI', date: 'Дата', seller: 'Продавец', buyer: 'Покупатель',
      product: 'Товар', size: 'Размер', qty: 'Кол-во', unitPrice: 'Цена', amount: 'Сумма',
      goods: 'Товары', freight: 'Доставка', total: 'Итого', terms: 'Условия', payment: 'Оплата',
      delivery: 'Поставка', notes: 'Примечания', bankDetails: 'Банковские реквизиты', beneficiary: 'Получатель',
      bank: 'Банк', account: 'Счёт', tel: 'Телефон', address: 'Адрес', country: 'Страна',
      sellerSig: 'Подпись продавца', buyerSig: 'Подпись покупателя' },
    zh: { title: '形式发票', piNo: 'PI 编号', date: '日期', seller: '卖家', buyer: '买家',
      product: '产品', size: '尺寸', qty: '数量', unitPrice: '单价', amount: '金额',
      goods: '货款', freight: '运费', total: '总价', terms: '条款', payment: '付款方式',
      delivery: '交货期', notes: '备注', bankDetails: '银行信息', beneficiary: '收款人',
      bank: '银行', account: '账号', tel: '电话', address: '地址', country: '国家',
      sellerSig: '卖家签字', buyerSig: '买家签字' },
    uz: { title: 'PROFORMA HISOB-FAKTURA', piNo: 'PI raqami', date: 'Sana', seller: 'Sotuvchi', buyer: 'Xaridor', product: 'Mahsulot', size: 'O\'lcham', qty: 'Miqdor', unitPrice: 'Birlik narxi', amount: 'Summa', goods: 'Tovarlar', freight: 'Yetkazib berish', total: 'Jami', terms: 'Shartlar', payment: 'To\'lov', delivery: 'Yetkazib berish muddati', notes: 'Izohlar', bankDetails: 'Bank rekvizitlari', beneficiary: 'Qabul qiluvchi', bank: 'Bank', account: 'Hisob raqami', tel: 'Telefon', address: 'Manzil', country: 'Mamlakat', sellerSig: 'Sotuvchi imzosi', buyerSig: 'Xaridor imzosi' },
    kk: { title: 'ПРОФОРМА ШОТ', piNo: 'PI нөмірі', date: 'Күні', seller: 'Сатушы', buyer: 'Сатып алушы', product: 'Тауар', size: 'Өлшемі', qty: 'Саны', unitPrice: 'Бірлік бағасы', amount: 'Сомасы', goods: 'Тауарлар', freight: 'Жеткізу', total: 'Барлығы', terms: 'Шарттар', payment: 'Төлем', delivery: 'Жеткізу мерзімі', notes: 'Ескертпелер', bankDetails: 'Банк деректемелері', beneficiary: 'Алушы', bank: 'Банк', account: 'Шот нөмірі', tel: 'Телефон', address: 'Мекенжай', country: 'Ел', sellerSig: 'Сатушы қолы', buyerSig: 'Сатып алушы қолы' },
    ky: { title: 'ПРОФОРМА ЭСЕП', piNo: 'PI номери', date: 'Датасы', seller: 'Сатуучу', buyer: 'Сатып алуучу', product: 'Товар', size: 'Өлчөмү', qty: 'Саны', unitPrice: 'Бирдик баасы', amount: 'Суммасы', goods: 'Товарлар', freight: 'Жеткирүү', total: 'Жалпы', terms: 'Шарттар', payment: 'Төлөм', delivery: 'Жеткирүү мөөнөтү', notes: 'Эскертүүлөр', bankDetails: 'Банк реквизиттери', beneficiary: 'Алуучу', bank: 'Банк', account: 'Эсеп номери', tel: 'Телефон', address: 'Дарек', country: 'Өлкө', sellerSig: 'Сатуучунун колу', buyerSig: 'Сатып алуучунун колу' },
    tj: { title: 'ПРОФОРМА-ҲИСОБ', piNo: 'Рақами PI', date: 'Сана', seller: 'Фурӯшанда', buyer: 'Харидор', product: 'Мол', size: 'Андоза', qty: 'Миқдор', unitPrice: 'Нархи воҳид', amount: 'Маблағ', goods: 'Молҳо', freight: 'Интиқол', total: 'Ҷамъ', terms: 'Шартҳо', payment: 'Пардохт', delivery: 'Мӯҳлати интиқол', notes: 'Эзоҳҳо', bankDetails: 'Маълумоти бонкӣ', beneficiary: 'Қабулкунанда', bank: 'Бонк', account: 'Рақами ҳисоб', tel: 'Телефон', address: 'Суроға', country: 'Кишвар', sellerSig: 'Имзои фурӯшанда', buyerSig: 'Имзои харидор' },
    tr: { title: 'PROFORMA FATURA', piNo: 'PI No.', date: 'Tarih', seller: 'Satıcı', buyer: 'Alıcı', product: 'Ürün', size: 'Ölçü', qty: 'Adet', unitPrice: 'Birim Fiyat', amount: 'Tutar', goods: 'Ürünler', freight: 'Nakliye', total: 'Toplam', terms: 'Şartlar', payment: 'Ödeme', delivery: 'Teslim Süresi', notes: 'Notlar', bankDetails: 'Banka Bilgileri', beneficiary: 'Lehtar', bank: 'Banka', account: 'Hesap No.', tel: 'Telefon', address: 'Adres', country: 'Ülke', sellerSig: 'Satıcı imzası', buyerSig: 'Alıcı imzası' },
    az: { title: 'PROFORMA QAYIMƏ', piNo: 'PI nömrəsi', date: 'Tarix', seller: 'Satıcı', buyer: 'Alıcı', product: 'Məhsul', size: 'Ölçü', qty: 'Miqdar', unitPrice: 'Vahid qiyməti', amount: 'Məbləğ', goods: 'Məhsullar', freight: 'Çatdırılma', total: 'Cəmi', terms: 'Şərtlər', payment: 'Ödəniş', delivery: 'Çatdırılma müddəti', notes: 'Qeydlər', bankDetails: 'Bank rekvizitləri', beneficiary: 'Alan', bank: 'Bank', account: 'Hesab nömrəsi', tel: 'Telefon', address: 'Ünvan', country: 'Ölkə', sellerSig: 'Satıcının imzası', buyerSig: 'Alıcının imzası' },
    ar: { title: 'فاتورة أولية', piNo: 'رقم الفاتورة', date: 'التاريخ', seller: 'البائع', buyer: 'المشتري', product: 'المنتج', size: 'المقاس', qty: 'الكمية', unitPrice: 'سعر الوحدة', amount: 'المبلغ', goods: 'البضائع', freight: 'الشحن', total: 'الإجمالي', terms: 'الشروط', payment: 'الدفع', delivery: 'مدة التسليم', notes: 'ملاحظات', bankDetails: 'بيانات البنك', beneficiary: 'المستفيد', bank: 'البنك', account: 'رقم الحساب', tel: 'الهاتف', address: 'العنوان', country: 'الدولة', sellerSig: 'توقيع البائع', buyerSig: 'توقيع المشتري' },
    fa: { title: 'پیش‌فاکتور', piNo: 'شماره پیش‌فاکتور', date: 'تاریخ', seller: 'فروشنده', buyer: 'خریدار', product: 'محصول', size: 'اندازه', qty: 'تعداد', unitPrice: 'قیمت واحد', amount: 'مبلغ', goods: 'کالاها', freight: 'حمل', total: 'مجموع', terms: 'شرایط', payment: 'پرداخت', delivery: 'زمان تحویل', notes: 'یادداشت‌ها', bankDetails: 'اطلاعات بانکی', beneficiary: 'ذینفع', bank: 'بانک', account: 'شماره حساب', tel: 'تلفن', address: 'نشانی', country: 'کشور', sellerSig: 'امضای فروشنده', buyerSig: 'امضای خریدار' },
    ur: { title: 'پروفارما انوائس', piNo: 'PI نمبر', date: 'تاریخ', seller: 'فروخت کنندہ', buyer: 'خریدار', product: 'مصنوعات', size: 'سائز', qty: 'مقدار', unitPrice: 'فی اکائی قیمت', amount: 'رقم', goods: 'سامان', freight: 'ترسیل', total: 'کل', terms: 'شرائط', payment: 'ادائیگی', delivery: 'ترسیل کی مدت', notes: 'نوٹس', bankDetails: 'بینک کی تفصیلات', beneficiary: 'وصول کنندہ', bank: 'بینک', account: 'اکاؤنٹ نمبر', tel: 'فون', address: 'پتہ', country: 'ملک', sellerSig: 'فروخت کنندہ کے دستخط', buyerSig: 'خریدار کے دستخط' },
    es: { title: 'FACTURA PROFORMA', piNo: 'N.º PI', date: 'Fecha', seller: 'Vendedor', buyer: 'Comprador', product: 'Producto', size: 'Tamaño', qty: 'Cantidad', unitPrice: 'Precio unitario', amount: 'Importe', goods: 'Mercancía', freight: 'Flete', total: 'Total', terms: 'Condiciones', payment: 'Pago', delivery: 'Plazo de entrega', notes: 'Notas', bankDetails: 'Datos bancarios', beneficiary: 'Beneficiario', bank: 'Banco', account: 'N.º de cuenta', tel: 'Teléfono', address: 'Dirección', country: 'País', sellerSig: 'Firma del vendedor', buyerSig: 'Firma del comprador' },
    pt: { title: 'FATURA PROFORMA', piNo: 'N.º PI', date: 'Data', seller: 'Vendedor', buyer: 'Comprador', product: 'Produto', size: 'Tamanho', qty: 'Quantidade', unitPrice: 'Preço unitário', amount: 'Valor', goods: 'Mercadorias', freight: 'Frete', total: 'Total', terms: 'Condições', payment: 'Pagamento', delivery: 'Prazo de entrega', notes: 'Observações', bankDetails: 'Dados bancários', beneficiary: 'Beneficiário', bank: 'Banco', account: 'N.º da conta', tel: 'Telefone', address: 'Endereço', country: 'País', sellerSig: 'Assinatura do vendedor', buyerSig: 'Assinatura do comprador' },
    fr: { title: 'FACTURE PROFORMA', piNo: 'N° PI', date: 'Date', seller: 'Vendeur', buyer: 'Acheteur', product: 'Produit', size: 'Taille', qty: 'Quantité', unitPrice: 'Prix unitaire', amount: 'Montant', goods: 'Marchandises', freight: 'Fret', total: 'Total', terms: 'Conditions', payment: 'Paiement', delivery: 'Délai de livraison', notes: 'Remarques', bankDetails: 'Coordonnées bancaires', beneficiary: 'Bénéficiaire', bank: 'Banque', account: 'N° de compte', tel: 'Téléphone', address: 'Adresse', country: 'Pays', sellerSig: 'Signature du vendeur', buyerSig: 'Signature de l\'acheteur' },
    de: { title: 'PROFORMA-RECHNUNG', piNo: 'PI-Nr.', date: 'Datum', seller: 'Verkäufer', buyer: 'Käufer', product: 'Produkt', size: 'Größe', qty: 'Menge', unitPrice: 'Einzelpreis', amount: 'Betrag', goods: 'Waren', freight: 'Fracht', total: 'Gesamt', terms: 'Bedingungen', payment: 'Zahlung', delivery: 'Lieferzeit', notes: 'Anmerkungen', bankDetails: 'Bankdaten', beneficiary: 'Begünstigter', bank: 'Bank', account: 'Kontonummer', tel: 'Telefon', address: 'Adresse', country: 'Land', sellerSig: 'Unterschrift Verkäufer', buyerSig: 'Unterschrift Käufer' },
  };
  const piLangMode = (d) => (d && PI_LANGS[d.lang] ? d.lang : 'en-ru');
  const piLangs = (d) => PI_LANGS[piLangMode(d)];
  const piL = (d, key, upper) => {
    const v = piLangs(d).map((l) => PI_LABELS[l][key] || key).join(' · ');
    return upper ? v.toUpperCase() : v;
  };
  const piSummaryLang = (d) => {
    // v5.0.5 摘要语言独立可选；v5.0.7 扩到全部单语种，没选过才按 PDF 生成语言推导
    if (d && PI_SINGLE_LANGS.includes(d.summaryLang)) return d.summaryLang;
    const ls = piLangs(d);
    return ls.length === 1 ? ls[0] : (ls.includes('ru') ? 'ru' : ls[ls.length - 1]);
  };
  // v3.6.1：联系方式拆栏。旧版 sellerContact/buyerContact 合并文本自动迁移：
  // 邮箱按格式识别；带 WhatsApp/Tel/电话 标签的归对应栏；纯号码归电话；其余归地址。
  function migrateContactFields(d, prefix) {
    if (!d || typeof d !== 'object') return d;
    const keys = ['Phone', 'WhatsApp', 'Email', 'Address'];
    keys.forEach((k) => { if (d[prefix + k] == null) d[prefix + k] = ''; });
    // v3.7.4：WhatsApp/邮箱是用户可填项，不预填示例；旧预览示例值（如 *.example）自动清除，留空待填
    keys.forEach((k) => {
      if (/\.example\b|@example\./i.test(String(d[prefix + k] || ''))) d[prefix + k] = '';
    });
    const old = String(d[prefix + 'Contact'] || '').trim();
    if (old && !keys.some((k) => String(d[prefix + k] || '').trim())) {
      const rest = [];
      old.split(/\r?\n|;|；/).map((x) => x.trim()).filter(Boolean).forEach((line) => {
        const email = line.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
        if (email && !d[prefix + 'Email']) {
          d[prefix + 'Email'] = email[0];
          const left = line.replace(email[0], '').replace(/^(e-?mail|邮箱)\s*[:：]?\s*/i, '').trim();
          if (left) rest.push(left);
          return;
        }
        let m = line.match(/^(?:whats\s*app|wa|微信同号)\s*[:：]?\s*(.+)$/i);
        if (m && !d[prefix + 'WhatsApp']) { d[prefix + 'WhatsApp'] = m[1].trim(); return; }
        m = line.match(/^(?:tel(?:ephone)?|phone|mobile|电话|手机)\s*[:：]?\s*(.+)$/i);
        if (m && !d[prefix + 'Phone']) { d[prefix + 'Phone'] = m[1].trim(); return; }
        m = line.match(/^(?:address|addr|地址)\s*[:：]?\s*(.+)$/i);
        if (m && !d[prefix + 'Address']) { d[prefix + 'Address'] = m[1].trim(); return; }
        if (/^\+?[\d][\d\s().-]{5,}$/.test(line) && !d[prefix + 'Phone']) {
          d[prefix + 'Phone'] = line; return;
        }
        rest.push(line);
      });
      if (rest.length && !d[prefix + 'Address']) d[prefix + 'Address'] = rest.join('\n');
    }
    delete d[prefix + 'Contact'];
    return d;
  }
  function migratePiContacts(d) {
    migrateContactFields(d, 'seller');
    migrateContactFields(d, 'buyer');
    return d;
  }
  function piContactLines(d, prefix) {
    migrateContactFields(d, prefix);
    return [
      [piL(d, 'tel'), d[prefix + 'Phone']],
      ['WhatsApp', d[prefix + 'WhatsApp']],
      ['Email', d[prefix + 'Email']],
      [piL(d, 'address'), d[prefix + 'Address']],
    ].filter((x) => String(x[1] || '').trim())
      .map((x) => x[0] + ': ' + String(x[1]).trim());
  }
  function collectPi() {
    const panel = document.getElementById('dfy-pi');
    const d = { items: [] };
    panel.querySelectorAll('[data-dfy-pi]').forEach((el) => { d[el.dataset.dfyPi] = el.value.trim(); });
    panel.querySelectorAll('.dfy-pi-item').forEach((row) => {
      const it = {};
      row.querySelectorAll('[data-dfy-item]').forEach((el) => { it[el.dataset.dfyItem] = el.value.trim(); });
      it.image = row.dataset.dfyImage || '';
      if (it.model || it.spec || it.size || it.qty || it.price || it.image) d.items.push(it);
    });
    if (!d.items.length) d.items.push({ model: '', spec: '', size: '', qty: '', price: '', image: '' });
    d.freight = d.freight || '0';
    // v5.1.0 合同章/卖家签字：图存模板（dfyPiSettings），当前 PI 只带开关+生成用图
    d.stampEnabled = piStampEnabled;
    d.stampImage = (piStampEnabled && dfyPiSettings && dfyPiSettings.stampImage) || '';
    d.signatureEnabled = piSignatureEnabled;
    d.signatureImage = (piSignatureEnabled && dfyPiSettings && dfyPiSettings.signatureImage) || '';
    return d;
  }
  function piField(label, key, opts) {
    opts = opts || {};
    const lab = document.createElement('label');
    if (opts.wide) lab.className = 'dfy-pi-wide';
    lab.appendChild(document.createTextNode(label));
    const el = document.createElement(opts.area ? 'textarea' : 'input');
    el.dataset.dfyPi = key;
    if (opts.area) el.rows = opts.rows || 2;
    else el.type = opts.type || 'text';
    if (opts.placeholder) el.placeholder = opts.placeholder;
    if (opts.step) el.step = opts.step;
    if (opts.min !== undefined) el.min = opts.min;
    lab.appendChild(el);
    return lab;
  }
  const PI_LANG_OPTIONS = [['en-ru', 'English + Русский · 英俄双语', '英俄 EN+RU'],
    ['en', 'English only · 纯英文', '纯英文 EN'], ['ru', 'Русский · 纯俄文', '纯俄文 RU'],
    ['zh-en', '中文 + English · 中英双语', '中英 ZH+EN'], ['zh-ru', '中文 + Русский · 中俄双语', '中俄 ZH+RU'],
    ['zh', '中文 · 纯中文', '纯中文 ZH']]
    .concat(PI_EXTRA_LANGS.flatMap(([c, zh, native]) => [
      [c, native + ' · 纯' + zh, '纯' + zh + ' ' + c.toUpperCase()],
      ['en-' + c, 'English + ' + native + ' · 英' + zh.replace(/文$/, '') + '双语',
        '英' + zh.replace(/文$/, '') + ' EN+' + c.toUpperCase()],
    ]));
  const PI_SUMMARY_LANG_OPTIONS = [['ru', 'Русский · 俄文', '俄文 RU'], ['en', 'English · 英文', '英文 EN'],
    ['zh', '中文', '中文 ZH']]
    .concat(PI_EXTRA_LANGS.map(([c, zh, native]) => [c, native + ' · ' + zh, zh + ' ' + c.toUpperCase()]));
  function piLangSelect(short, kind) {
    const isSummary = kind === 'summaryLang';
    const OPTIONS = isSummary ? PI_SUMMARY_LANG_OPTIONS : PI_LANG_OPTIONS;
    const fallback = isSummary ? 'ru' : 'en-ru';
    // v5.0.4 自定义下拉（原生 select 展开选项白底白字看不见）；对外仍是 .value 读写，
    // collectPi/fillPiForm/双向同步逻辑不变。菜单 fixed 定位不被面板 overflow 裁掉。
    const wrap = document.createElement('div');
    wrap.className = 'dfy-pi-lang-dd';
    wrap.dataset.dfyPi = isSummary ? 'summaryLang' : 'lang';
    wrap.title = isSummary ? '摘要语言（填入输入框的摘要用哪种语言，自动记住）' : '生成语言（PDF/打印，自动记住）';
    const trigger = document.createElement('button');
    trigger.type = 'button'; trigger.className = 'dfy-pi-lang-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    const cur = document.createElement('span'); cur.className = 'dfy-pi-lang-cur';
    const caret = document.createElement('span'); caret.className = 'dfy-pi-lang-caret'; caret.textContent = '▾';
    trigger.append(cur, caret);
    const menu = document.createElement('div');
    menu.className = 'dfy-pi-lang-menu'; menu.setAttribute('role', 'listbox');
    let value = fallback;
    const paint = () => {
      const opt = OPTIONS.find(([v]) => v === value) || OPTIONS.find(([v]) => v === fallback) || OPTIONS[0];
      cur.textContent = short ? opt[2] : opt[1];
      menu.querySelectorAll('.dfy-pi-lang-opt').forEach((o) => {
        const on = o.dataset.lang === value;
        o.classList.toggle('dfy-active', on);
        o.setAttribute('aria-selected', String(on));
        o.querySelector('.dfy-pi-lang-check').textContent = on ? '✓' : '';
      });
    };
    const close = () => {
      wrap.classList.remove('dfy-open'); trigger.setAttribute('aria-expanded', 'false');
      menu.classList.remove('dfy-open'); menu.remove();
    };
    const place = () => {
      const r = trigger.getBoundingClientRect();
      const w = Math.max(r.width, short ? 190 : 250);
      menu.style.width = w + 'px';
      menu.style.left = Math.round(Math.max(6, Math.min(r.left, window.innerWidth - w - 6))) + 'px';
      const mh = menu.offsetHeight || 220;
      // 下方放不下就向上展开（底部快捷选择在面板最底，必须向上）
      menu.style.top = Math.round(r.bottom + 6 + mh <= window.innerHeight - 6 ? r.bottom + 6 : Math.max(6, r.top - mh - 6)) + 'px';
    };
    OPTIONS.forEach(([v, t, s]) => {
      const o = document.createElement('button');
      o.type = 'button'; o.className = 'dfy-pi-lang-opt'; o.dataset.lang = v;
      o.setAttribute('role', 'option');
      const check = document.createElement('span'); check.className = 'dfy-pi-lang-check';
      const txt = document.createElement('span'); txt.textContent = short ? s : t;
      o.append(check, txt);
      o.onclick = async (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        value = v; paint(); close();
        // 同类选择器双向同步（生成语言只留底部一处；摘要语言独立）
        document.querySelectorAll('#dfy-pi [data-dfy-pi="' + wrap.dataset.dfyPi + '"]')
          .forEach((el) => { el.value = value; });
        updatePiSummaryBtn();
        await ensurePiData();
        dfyPiSettings[wrap.dataset.dfyPi] = value;
        dfyStore.save('dfyPiSettingsV1', dfyPiSettings);
      };
      menu.appendChild(o);
    });
    trigger.onclick = (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const open = !wrap.classList.contains('dfy-open');
      document.querySelectorAll('#dfy-pi .dfy-pi-lang-dd.dfy-open').forEach((el) => el.classList.remove('dfy-open'));
      document.querySelectorAll('.dfy-pi-lang-menu.dfy-open').forEach((el) => { el.classList.remove('dfy-open'); el.remove(); });
      if (open) {
        wrap.classList.add('dfy-open'); trigger.setAttribute('aria-expanded', 'true');
        // v5.0.6 菜单挂 body 顶层渲染全部选项，不被面板 overflow/毛玻璃裁掉
        const panel = document.getElementById('dfy-pi');
        menu.dataset.dfyTheme = (panel && panel.dataset.dfyTheme) || 'dark';
        document.body.appendChild(menu);
        menu.classList.add('dfy-open');
        paint(); place();
      } else close();
    };
    const onDoc = (ev) => {
      if (!wrap.isConnected) { document.removeEventListener('pointerdown', onDoc, true); return; }
      if (ev.target && ((ev.target.closest && ev.target.closest('.dfy-pi-lang-dd') === wrap) || menu.contains(ev.target))) return;
      close();
    };
    document.addEventListener('pointerdown', onDoc, true);
    // v5.0.7 根修点语言退出 PI：菜单挂 body 顶层后，旧版残留的「点面板外关闭」
    // 监听（无菜单豁免、teardown 没注销）把菜单点击当面板外点击关掉 PI。
    // window 捕获先于 document 捕获：语言菜单/触发器的 pointerdown 在此拦下，
    // 旧监听根本收不到；click 不受影响，选项/触发器照常工作。
    const onWinDown = (ev) => {
      const t = ev.target;
      if (t && t.closest && t.closest('.dfy-pi-lang-menu,.dfy-pi-lang-dd')) ev.stopPropagation();
    };
    window.addEventListener('pointerdown', onWinDown, true);
    const onKey = (ev) => {
      if (ev.key !== 'Escape' || !menu.classList.contains('dfy-open')) return;
      ev.preventDefault(); ev.stopPropagation(); close(); // 只关菜单，不关 PI 面板
    };
    window.addEventListener('keydown', onKey, true);
    if (typeof dfyOnDispose === 'function') dfyOnDispose(() => {
      document.removeEventListener('pointerdown', onDoc, true);
      window.removeEventListener('pointerdown', onWinDown, true);
      window.removeEventListener('keydown', onKey, true);
      menu.remove();
    });
    wrap.append(trigger);
    Object.defineProperty(wrap, 'value', {
      get: () => value,
      set: (v) => { value = OPTIONS.some(([x]) => x === v) ? v : fallback; paint(); },
    });
    paint();
    return wrap;
  }
  // v5.0.0：「生成 PI PDF」按钮旁的生成语言快捷选择，不用滚回表单顶部
  function piLangQuick() {
    const lab = document.createElement('div');
    lab.className = 'dfy-pi-lang-quick';
    lab.appendChild(document.createTextNode('生成语言'));
    lab.appendChild(piLangSelect(true));
    return lab;
  }
  // v5.0.5：摘要按钮旁的摘要语言选择（俄/英/中），与 PDF 生成语言互不影响
  function piSummaryLangQuick() {
    const lab = document.createElement('div');
    lab.className = 'dfy-pi-summary-lang';
    lab.appendChild(document.createTextNode('摘要语言'));
    lab.appendChild(piLangSelect(true, 'summaryLang'));
    return lab;
  }
  function updatePiSummaryBtn() {
    const panel = document.getElementById('dfy-pi');
    if (!panel) return;
    const sel = panel.querySelector('[data-dfy-pi="summaryLang"]');
    const langSel = panel.querySelector('[data-dfy-pi="lang"]');
    const btn = panel.querySelector('.dfy-pi-summary-btn');
    if (!btn || (!sel && !langSel)) return;
    const lang = piSummaryLang({ summaryLang: sel && sel.value, lang: langSel && langSel.value });
    btn.textContent = '摘要填入';
    btn.title = (PI_LANG_NAMES[lang] || '俄文') + '摘要填入输入框（检查后点发送，不自动发）';
  }
  function resizeImageFile(file) {
    // 产品图压缩到最长边 700px JPEG 再存，避免 chrome.storage 配额爆掉
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, 700 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读不了')); };
      img.src = url;
    });
  }
  // v5.1.0 合同章/签字图处理：压缩、去白底（近白低饱和像素变透明，红章/黑字保留）、
  // 裁掉透明边，导出 PNG 保留透明，盖到 PI 上不带白框
  function processSealImageFile(file, maxSide) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const scale = Math.min(1, (maxSide || 700) / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const data = ctx.getImageData(0, 0, c.width, c.height);
          const px = data.data;
          let minX = c.width, minY = c.height, maxX = -1, maxY = -1;
          for (let y = 0; y < c.height; y++) {
            for (let x = 0; x < c.width; x++) {
              const i = (y * c.width + x) * 4;
              const r = px[i], g = px[i + 1], b = px[i + 2];
              const mn = Math.min(r, g, b), sat = Math.max(r, g, b) - mn;
              if (mn > 245 && sat < 18) px[i + 3] = 0;
              else if (mn > 205 && sat < 35) px[i + 3] = Math.round(px[i + 3] * Math.max(0, (245 - mn) / 40));
              if (px[i + 3] > 12) {
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (y < minY) minY = y; if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX < 0) { reject(new Error('图片是空白的')); return; }
          ctx.putImageData(data, 0, 0);
          const pad = 4;
          minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
          maxX = Math.min(c.width - 1, maxX + pad); maxY = Math.min(c.height - 1, maxY + pad);
          const out = document.createElement('canvas');
          out.width = maxX - minX + 1; out.height = maxY - minY + 1;
          out.getContext('2d').drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
          let dataUrl = out.toDataURL('image/png');
          if (dataUrl.length > 900000) { // 太大再缩一档，防 chrome.storage 配额
            const s2 = 480 / Math.max(out.width, out.height);
            const c2 = document.createElement('canvas');
            c2.width = Math.max(1, Math.round(out.width * s2));
            c2.height = Math.max(1, Math.round(out.height * s2));
            c2.getContext('2d').drawImage(out, 0, 0, c2.width, c2.height);
            dataUrl = c2.toDataURL('image/png');
          }
          resolve(dataUrl);
        } catch (e) { reject(e); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读不了')); };
      img.src = url;
    });
  }
  function trimCanvasToDataUrl(src) {
    const ctx = src.getContext('2d');
    const data = ctx.getImageData(0, 0, src.width, src.height);
    const px = data.data;
    let minX = src.width, minY = src.height, maxX = -1, maxY = -1;
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        if (px[(y * src.width + x) * 4 + 3] > 12) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return '';
    const pad = 10;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(src.width - 1, maxX + pad); maxY = Math.min(src.height - 1, maxY + pad);
    const out = document.createElement('canvas');
    out.width = maxX - minX + 1; out.height = maxY - minY + 1;
    out.getContext('2d').drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
  const PI_SEAL_KINDS = {
    stamp: { imgKey: 'stampImage', onKey: 'stampEnabled', name: '合同章', empty: '还没上传合同章',
      hint: '上传一次自动记住，生成 PI 时盖在卖家签字处。透明底 PNG 最好，白底图会自动去白底。',
      toggle: '在 PI 上盖章', upload: '上传合同章', change: '换合同章' },
    signature: { imgKey: 'signatureImage', onKey: 'signatureEnabled', name: '卖家签字', empty: '还没上传签字',
      hint: '可上传签字图片，也可点「手写签名」直接写。上传一次自动记住，生成 PI 时落在卖家签字线上。',
      toggle: '在 PI 上签字', upload: '上传签字图', change: '换签字图' },
  };
  function piSealEnabled(kind) { return kind === 'stamp' ? piStampEnabled : piSignatureEnabled; }
  function setPiSealEnabled(kind, on) {
    if (kind === 'stamp') piStampEnabled = !!on; else piSignatureEnabled = !!on;
  }
  function paintPiSeals() {
    const panel = document.getElementById('dfy-pi');
    if (!panel) return;
    Object.keys(PI_SEAL_KINDS).forEach((kind) => {
      const box = panel.querySelector('[data-dfy-seal="' + kind + '"]');
      if (!box) return;
      const cfg = PI_SEAL_KINDS[kind];
      const image = (dfyPiSettings && dfyPiSettings[cfg.imgKey]) || '';
      const img = box.querySelector('.dfy-pi-seal-img');
      const empty = box.querySelector('.dfy-pi-seal-empty');
      const up = box.querySelector('.dfy-pi-seal-upload');
      const rm = box.querySelector('.dfy-pi-seal-remove');
      const tog = box.querySelector('.dfy-pi-stamp-toggle input');
      if (image) { img.src = image; img.style.display = 'block'; empty.style.display = 'none'; }
      else { img.removeAttribute('src'); img.style.display = 'none'; empty.style.display = 'block'; }
      up.textContent = image ? cfg.change : cfg.upload;
      rm.disabled = !image;
      tog.checked = piSealEnabled(kind);
      tog.disabled = !image;
    });
  }
  async function savePiSeal(bar, kind, image, toast) {
    await ensurePiData();
    const cfg = PI_SEAL_KINDS[kind];
    dfyPiSettings[cfg.imgKey] = image || '';
    if (image) { setPiSealEnabled(kind, true); dfyPiSettings[cfg.onKey] = true; }
    dfyStore.save('dfyPiSettingsV1', dfyPiSettings);
    paintPiSeals();
    if (toast) showToast(bar, toast);
  }
  function openSignaturePad(bar) {
    document.querySelectorAll('.dfy-sig-pad-mask').forEach((n) => n.remove());
    const panel = document.getElementById('dfy-pi');
    const mask = document.createElement('div');
    mask.className = 'dfy-sig-pad-mask';
    const pad = document.createElement('div');
    pad.className = 'dfy-sig-pad';
    pad.dataset.dfyTheme = (panel && panel.dataset.dfyTheme) || 'dark';
    const title = document.createElement('div');
    title.className = 'dfy-sig-pad-title';
    title.textContent = '手写签名（鼠标/手指/触控笔在白纸上写）';
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 480;
    const row = document.createElement('div');
    row.className = 'dfy-sig-pad-row';
    const mkBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; if (cls) b.className = cls; b.onclick = fn;
      return b;
    };
    let dirty = false;
    const close = () => {
      window.removeEventListener('keydown', onKey, true);
      mask.remove();
    };
    const onKey = (ev) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault(); ev.stopPropagation(); close(); // 只关签名板，不关 PI
    };
    window.addEventListener('keydown', onKey, true);
    row.append(
      mkBtn('清空重写', '', () => {
        canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
        dirty = false;
      }),
      mkBtn('取消', '', close),
      mkBtn('用这个签名', 'dfy-sig-use', async () => {
        if (!dirty) { showToast(bar, '先在白纸上写签名'); return; }
        const dataUrl = trimCanvasToDataUrl(canvas);
        if (!dataUrl) { showToast(bar, '先在白纸上写签名'); return; }
        close();
        await savePiSeal(bar, 'signature', dataUrl, '签名已记住，生成 PI 时自动签上');
      }),
    );
    pad.append(title, canvas, row);
    mask.appendChild(pad);
    mask.addEventListener('pointerdown', (ev) => { if (ev.target === mask) close(); });
    document.body.appendChild(mask);
    const ctx = canvas.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#17202a'; ctx.lineWidth = 5;
    let drawing = false, last = null, mid = null;
    const pos = (ev) => {
      const r = canvas.getBoundingClientRect();
      return { x: (ev.clientX - r.left) * canvas.width / r.width,
        y: (ev.clientY - r.top) * canvas.height / r.height };
    };
    canvas.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      drawing = true; last = pos(ev); mid = last; dirty = true;
      ctx.beginPath(); ctx.arc(last.x, last.y, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#17202a'; ctx.fill();
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!drawing) return;
      ev.preventDefault();
      const p = pos(ev);
      const m = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
      ctx.beginPath(); ctx.moveTo(mid.x, mid.y);
      ctx.quadraticCurveTo(last.x, last.y, m.x, m.y); ctx.stroke();
      last = p; mid = m;
    });
    const stop = () => { drawing = false; last = null; mid = null; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
  }
  function piSealField(bar, kind) {
    const cfg = PI_SEAL_KINDS[kind];
    const box = document.createElement('div');
    box.className = 'dfy-pi-stamp';
    box.dataset.dfySeal = kind;
    const preview = document.createElement('div');
    preview.className = 'dfy-pi-stamp-preview' + (kind === 'signature' ? ' dfy-pi-sig-preview' : '');
    const img = document.createElement('img');
    img.className = 'dfy-pi-seal-img'; img.alt = cfg.name; img.style.display = 'none';
    const empty = document.createElement('span');
    empty.className = 'dfy-pi-seal-empty'; empty.textContent = cfg.empty;
    preview.append(img, empty);
    const main = document.createElement('div');
    main.className = 'dfy-pi-stamp-main';
    const row = document.createElement('div');
    row.className = 'dfy-pi-stamp-row';
    const file = document.createElement('input');
    file.type = 'file'; file.accept = 'image/*'; file.style.display = 'none';
    const up = document.createElement('button');
    up.type = 'button'; up.className = 'dfy-pi-seal-upload'; up.textContent = cfg.upload;
    up.onclick = () => file.click();
    file.onchange = async () => {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      try {
        const dataUrl = await processSealImageFile(f, kind === 'stamp' ? 700 : 900);
        await savePiSeal(bar, kind, dataUrl, cfg.name + '已记住，生成 PI 时自动用上');
      } catch (e) { showToast(bar, '这张图片读不了，换一张'); }
    };
    row.append(up, file);
    if (kind === 'signature') {
      const draw = document.createElement('button');
      draw.type = 'button'; draw.textContent = '✍ 手写签名';
      draw.onclick = () => openSignaturePad(bar);
      row.appendChild(draw);
    }
    const togLab = document.createElement('label');
    togLab.className = 'dfy-pi-stamp-toggle';
    const tog = document.createElement('input');
    tog.type = 'checkbox'; tog.checked = piSealEnabled(kind);
    tog.onchange = async () => {
      setPiSealEnabled(kind, tog.checked);
      await ensurePiData();
      dfyPiSettings[cfg.onKey] = tog.checked;
      dfyStore.save('dfyPiSettingsV1', dfyPiSettings);
      paintPiSeals();
      showToast(bar, tog.checked ? ('生成 PI 时会带' + cfg.name) : ('生成 PI 时不带' + cfg.name + '（图还留着）'));
    };
    togLab.append(tog, document.createTextNode(cfg.toggle));
    const rm = document.createElement('button');
    rm.type = 'button'; rm.className = 'dfy-pi-seal-remove'; rm.textContent = '删除';
    rm.onclick = async () => {
      if (!confirm('删除已记住的' + cfg.name + '？')) return;
      await savePiSeal(bar, kind, '', cfg.name + '已删除');
    };
    row.append(togLab, rm);
    const hint = document.createElement('div');
    hint.className = 'dfy-pi-stamp-hint'; hint.textContent = cfg.hint;
    main.append(row, hint);
    box.append(preview, main);
    return box;
  }
  function renderPiItems(bar, items) {
    const box = document.querySelector('#dfy-pi .dfy-pi-items');
    if (!box) return;
    box.textContent = '';
    (items && items.length ? items : [{ model: '', spec: '', size: '', qty: '', price: '', image: '' }])
      .forEach((it) => {
        const row = document.createElement('div');
        row.className = 'dfy-pi-item';
        row.dataset.dfyImage = it.image || '';
        const mk = (label, key, val, type) => {
          const lab = document.createElement('label');
          lab.appendChild(document.createTextNode(label));
          const el = document.createElement('input');
          el.dataset.dfyItem = key; el.value = val || ''; el.type = type || 'text';
          if (type === 'number') { el.min = '0'; el.step = 'any'; }
          el.oninput = updatePiTotals;
          lab.appendChild(el);
          return lab;
        };
        // 产品图：上传/预览/下载/复制（复制后可直接粘贴到 WhatsApp 发送）
        const imgBox = document.createElement('div');
        imgBox.style.cssText = 'grid-column:1/-1;display:flex;gap:8px;align-items:center;';
        const thumb = document.createElement('img');
        thumb.alt = '产品图';
        thumb.style.cssText = 'width:54px;height:54px;object-fit:cover;border-radius:10px;border:1px solid var(--dfy-p-line);display:' +
          (it.image ? 'block' : 'none') + ';border:1px solid var(--dfy-p-border);';
        if (it.image) thumb.src = it.image;
        const file = document.createElement('input');
        file.type = 'file'; file.accept = 'image/*'; file.style.display = 'none';
        const mkSmall = (label, fn) => {
          const b = document.createElement('button');
          b.type = 'button'; b.textContent = label;
          b.style.cssText = 'appearance:none;border:1px solid var(--dfy-p-border);background:transparent;' +
            'color:var(--dfy-p-sub);padding:3px 9px;border-radius:999px;font-size:11px;cursor:pointer;font-family:inherit;';
          b.onclick = fn;
          return b;
        };
        const upBtn = mkSmall(it.image ? '换产品图' : '＋产品图', () => file.click());
        const dlBtn = mkSmall('下载图', () => {
          if (!row.dataset.dfyImage) { showToast(bar, '先上传产品图'); return; }
          const a = document.createElement('a');
          a.href = row.dataset.dfyImage; a.download = 'product.jpg'; a.click();
        });
        const cpBtn = mkSmall('复制图', async () => {
          if (!row.dataset.dfyImage) { showToast(bar, '先上传产品图'); return; }
          try {
            const blob = await (await fetch(row.dataset.dfyImage)).blob();
            const bmp = await createImageBitmap(blob);
            const c = document.createElement('canvas');
            c.width = bmp.width; c.height = bmp.height;
            c.getContext('2d').drawImage(bmp, 0, 0);
            const png = await new Promise((r) => c.toBlob(r, 'image/png'));
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
            showToast(bar, '图片已复制，去输入框粘贴发送');
          } catch (e) { showToast(bar, '复制失败，用「下载图」再发送'); }
        });
        const rmBtn = mkSmall('删图', () => {
          row.dataset.dfyImage = ''; thumb.removeAttribute('src'); thumb.style.display = 'none';
          upBtn.textContent = '＋产品图';
        });
        file.onchange = async () => {
          const f = file.files && file.files[0];
          if (!f) return;
          try {
            const dataUrl = await resizeImageFile(f);
            row.dataset.dfyImage = dataUrl;
            thumb.src = dataUrl; thumb.style.display = 'block';
            upBtn.textContent = '换产品图';
            showToast(bar, '产品图已加入 PI');
          } catch (e) { showToast(bar, '这张图片读不了，换一张'); }
          file.value = '';
        };
        imgBox.append(thumb, upBtn, dlBtn, cpBtn, rmBtn, file);
        const del = document.createElement('button');
        del.type = 'button'; del.className = 'dfy-pi-del'; del.textContent = '✕'; del.title = '删除这一行产品';
        del.onclick = () => { row.remove(); updatePiTotals(); };
        row.append(
          mk('型号 Model', 'model', it.model), mk('规格 Spec', 'spec', it.spec),
          mk('尺寸 Size', 'size', it.size), mk('数量 Qty', 'qty', it.qty, 'number'),
          mk('单价 USD', 'price', it.price, 'number'), del, imgBox,
        );
        box.appendChild(row);
      });
    updatePiTotals();
  }
  function updatePiTotals() {
    const panel = document.getElementById('dfy-pi');
    if (!panel) return;
    const t = piTotals(collectPi());
    const set = (cls, v) => { const el = panel.querySelector(cls); if (el) el.textContent = v; };
    set('.dfy-pi-goods', piMoney(t.goods));
    set('.dfy-pi-freight-v', piMoney(t.freight));
    set('.dfy-pi-total-v', piMoney(t.total));
  }
  function fillPiForm(d) {
    migratePiContacts(d);
    if (!PI_LANGS[d.lang]) d.lang = (dfyPiSettings && PI_LANGS[dfyPiSettings.lang]) ? dfyPiSettings.lang : 'en-ru';
    if (!PI_SINGLE_LANGS.includes(d.summaryLang))
      d.summaryLang = (dfyPiSettings && PI_SINGLE_LANGS.includes(dfyPiSettings.summaryLang))
        ? dfyPiSettings.summaryLang : piSummaryLang(d);
    const panel = document.getElementById('dfy-pi');
    if (!panel) return;
    panel.querySelectorAll('[data-dfy-pi]').forEach((el) => { el.value = d[el.dataset.dfyPi] || ''; });
    if (typeof d.stampEnabled === 'boolean') piStampEnabled = d.stampEnabled;
    else if (dfyPiSettings && typeof dfyPiSettings.stampEnabled === 'boolean') piStampEnabled = dfyPiSettings.stampEnabled;
    if (typeof d.signatureEnabled === 'boolean') piSignatureEnabled = d.signatureEnabled;
    else if (dfyPiSettings && typeof dfyPiSettings.signatureEnabled === 'boolean') piSignatureEnabled = dfyPiSettings.signatureEnabled;
    renderPiItems(document.getElementById('dfy-toolbar'), d.items);
    updatePiSummaryBtn();
    paintPiSeals();
  }
  // v5.0.7 摘要模板全语种：hello(piNo,date)/unit/freight/total/payment/delivery/close
  const PI_SUMMARY_TEXT = {
    en: { hello: (n, dt) => 'Hello! Please find our proforma invoice (PI) No. ' + n + ' dated ' + dt + '.', unit: 'pcs', freight: 'Freight', total: 'Total amount', payment: 'Payment terms', delivery: 'Delivery time', close: 'Please check and confirm. Thank you!' },
    zh: { hello: (n, dt) => '您好！这是我们的形式发票（PI）编号 ' + n + '，日期 ' + dt + '。', unit: '樘', freight: '运费', total: '总价', payment: '付款方式', delivery: '交货期', close: '请核对确认，谢谢！' },
    ru: { hello: (n, dt) => 'Здравствуйте! Отправляю вам проформу-инвойс (PI) № ' + n + ' от ' + dt + '.', unit: 'шт', freight: 'Доставка (freight)', total: 'Итого к оплате', payment: 'Условия оплаты', delivery: 'Срок производства/поставки', close: 'Пожалуйста, проверьте и подтвердите. Спасибо!' },
    uz: { hello: (n, dt) => 'Assalomu alaykum! ' + dt + ' sanadagi ' + n + ' raqamli proforma hisob-fakturamizni (PI) yuboraman.', unit: 'dona', freight: 'Yetkazib berish', total: 'Jami summa', payment: "To'lov shartlari", delivery: 'Yetkazib berish muddati', close: 'Iltimos, tekshirib tasdiqlang. Rahmat!' },
    kk: { hello: (n, dt) => 'Сәлеметсіз бе! ' + dt + ' күнгі ' + n + ' нөмірлі проформа шотымызды (PI) жіберемін.', unit: 'дана', freight: 'Жеткізу', total: 'Төленетін барлық сома', payment: 'Төлем шарттары', delivery: 'Жеткізу мерзімі', close: 'Тексеріп, растауыңызды сұраймын. Рақмет!' },
    ky: { hello: (n, dt) => 'Саламатсызбы! ' + dt + ' күнкү ' + n + ' номерлүү проформа эсебибизди (PI) жөнөтөм.', unit: 'даана', freight: 'Жеткирүү', total: 'Төлөнүүчү жалпы сумма', payment: 'Төлөм шарттары', delivery: 'Жеткирүү мөөнөтү', close: 'Текшерип, ырастап коюңуз. Рахмат!' },
    tj: { hello: (n, dt) => 'Салом! Проформа-ҳисоби (PI) № ' + n + ' аз ' + dt + '-ро мефиристам.', unit: 'дона', freight: 'Интиқол', total: 'Маблағи умумӣ', payment: 'Шартҳои пардохт', delivery: 'Мӯҳлати интиқол', close: 'Лутфан санҷед ва тасдиқ кунед. Ташаккур!' },
    tr: { hello: (n, dt) => 'Merhaba! ' + dt + ' tarihli ' + n + ' numaralı proforma faturamızı (PI) gönderiyorum.', unit: 'adet', freight: 'Nakliye', total: 'Toplam tutar', payment: 'Ödeme şartları', delivery: 'Teslim süresi', close: 'Lütfen kontrol edip onaylayın. Teşekkürler!' },
    az: { hello: (n, dt) => 'Salam! ' + dt + ' tarixli ' + n + ' nömrəli proforma qaiməmizi (PI) göndərirəm.', unit: 'ədəd', freight: 'Çatdırılma', total: 'Cəmi məbləğ', payment: 'Ödəniş şərtləri', delivery: 'Çatdırılma müddəti', close: 'Zəhmət olmasa yoxlayıb təsdiqləyin. Təşəkkürlər!' },
    ar: { hello: (n, dt) => 'مرحباً! أرسل إليكم الفاتورة الأولية (PI) رقم ' + n + ' بتاريخ ' + dt + '.', unit: 'قطعة', freight: 'الشحن', total: 'المبلغ الإجمالي', payment: 'شروط الدفع', delivery: 'مدة التسليم', close: 'يرجى التحقق والتأكيد. شكراً لكم!' },
    fa: { hello: (n, dt) => 'سلام! پیش‌فاکتور (PI) شماره ' + n + ' به تاریخ ' + dt + ' را ارسال می‌کنم.', unit: 'عدد', freight: 'حمل', total: 'مبلغ کل', payment: 'شرایط پرداخت', delivery: 'زمان تحویل', close: 'لطفاً بررسی و تأیید کنید. سپاسگزارم!' },
    ur: { hello: (n, dt) => 'السلام علیکم! ' + dt + ' کی پروفارما انوائس (PI) نمبر ' + n + ' بھیج رہا ہوں۔', unit: 'عدد', freight: 'ترسیل', total: 'کل رقم', payment: 'ادائیگی کی شرائط', delivery: 'ترسیل کی مدت', close: 'براہ کرم جانچ کر تصدیق کریں۔ شکریہ!' },
    es: { hello: (n, dt) => '¡Hola! Le envío nuestra factura proforma (PI) n.º ' + n + ' de fecha ' + dt + '.', unit: 'uds.', freight: 'Flete', total: 'Importe total', payment: 'Condiciones de pago', delivery: 'Plazo de entrega', close: 'Por favor, revísela y confírmela. ¡Gracias!' },
    pt: { hello: (n, dt) => 'Olá! Envio a nossa fatura proforma (PI) n.º ' + n + ' de ' + dt + '.', unit: 'un.', freight: 'Frete', total: 'Valor total', payment: 'Condições de pagamento', delivery: 'Prazo de entrega', close: 'Por favor, verifique e confirme. Obrigado!' },
    fr: { hello: (n, dt) => 'Bonjour ! Je vous envoie notre facture proforma (PI) n° ' + n + ' du ' + dt + '.', unit: 'pcs', freight: 'Fret', total: 'Montant total', payment: 'Conditions de paiement', delivery: 'Délai de livraison', close: 'Merci de vérifier et de confirmer. Merci !' },
    de: { hello: (n, dt) => 'Hallo! Ich sende Ihnen unsere Proforma-Rechnung (PI) Nr. ' + n + ' vom ' + dt + '.', unit: 'Stk.', freight: 'Fracht', total: 'Gesamtbetrag', payment: 'Zahlungsbedingungen', delivery: 'Lieferzeit', close: 'Bitte prüfen und bestätigen. Vielen Dank!' },
  };
  function piSummary(d) {
    const t = piTotals(d);
    const lang = piSummaryLang(d);
    const T = PI_SUMMARY_TEXT[lang] || PI_SUMMARY_TEXT.ru;
    const sep = (lang === 'zh') ? '：' : ': ';
    const itemLine = (it, i) => (i + 1) + ') ' + [it.model, it.spec, it.size].filter(Boolean).join(' ') +
      ' — ' + (it.qty || 0) + ' ' + T.unit + ' × ' + piMoney(it.price) + ' = ' + piMoney(piNum(it.qty) * piNum(it.price));
    const lines = [T.hello(d.piNo || '', d.date || piToday())];
    (d.items || []).forEach((it, i) => lines.push(itemLine(it, i)));
    if (t.freight) lines.push(T.freight + sep + piMoney(t.freight));
    lines.push(T.total + sep + piMoney(t.total));
    if (d.payment) lines.push(T.payment + sep + d.payment);
    if (d.delivery) lines.push(T.delivery + sep + d.delivery);
    lines.push(T.close);
    return lines.join('\n');
  }
  const piEsc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function piHtml(d) {
    migratePiContacts(d);
    const t = piTotals(d);
    const rows = (d.items || []).map((it, i) => '<tr class="' + (i % 2 ? 'z' : '') + '"><td class="c muted">' + (i + 1) + '</td><td><div class="prod">' +
      (it.image ? '<img src="' + it.image + '">' : '') +
      '<div><div class="model">' + piEsc(it.model) + '</div>' +
      (it.spec ? '<div class="spec">' + piEsc(it.spec) + '</div>' : '') + '</div></div>' +
      '</td><td class="c">' + piEsc(it.size) + '</td><td class="r">' + piEsc(it.qty) + '</td><td class="r">' + piMoney(it.price) +
      '</td><td class="r strong">' + piMoney(piNum(it.qty) * piNum(it.price)) + '</td></tr>').join('');
    const bank = [
      [piL(d, 'beneficiary'), d.bankBeneficiary], [piL(d, 'bank'), d.bankName],
      [piL(d, 'account'), d.bankAccount], ['SWIFT', d.bankSwift],
    ].filter((x) => x[1]).map((x) => '<div class="kv"><span>' + x[0] + '</span><b>' + piEsc(x[1]) + '</b></div>').join('');
    const sellerLines = piContactLines(d, 'seller').join('\n');
    const buyerLines = [d.buyerName && d.buyerCompany ? d.buyerName : '',
      d.buyerCountry ? piL(d, 'country') + ': ' + d.buyerCountry : '']
      .concat(piContactLines(d, 'buyer')).filter(Boolean).join('\n');
    return '<!doctype html><html><head><meta charset="utf-8"><title>' + piEsc(d.piNo || 'PI') + '</title>' +
      '<style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,"Microsoft YaHei",sans-serif;color:#17202a;font-size:13px;margin:0}' +
      '.top{display:block}' +
      '.title{text-align:center}h1{font-size:27px;letter-spacing:.14em;margin:0;padding-left:.14em;font-weight:800}.sub{color:#7a8694;letter-spacing:.28em;font-size:11px;margin-top:5px;padding-left:.28em}' +
      '.meta{display:flex;justify-content:space-between;color:#7a8694;font-size:12px;margin-bottom:22px}.meta b{color:#17202a}.rule{height:3px;background:#c5a253;margin:20px 0 4px}.rule2{height:1px;background:#1c2733;margin-bottom:14px}' +
      '.cols{display:flex;gap:16px}.card{flex:1;background:#f4f5f7;border:1px solid #e3e6ea;border-radius:12px;padding:16px 18px}' +
      '.label{color:#a8843c;font-size:10px;font-weight:700;letter-spacing:.18em;margin-bottom:8px}.name{font-size:16px;font-weight:700;margin-bottom:5px}' +
      '.lines{color:#46525f;line-height:1.65;white-space:pre-line}table{width:100%;border-collapse:separate;border-spacing:0;margin:22px 0 0;overflow:hidden;border:1px solid #e3e6ea;border-radius:12px}' +
      'th{background:#1c2733;color:#fff;padding:12px;text-align:left;font-size:11px;letter-spacing:.08em}th.r,td.r{text-align:right}th.c,td.c{text-align:center}' +
      'td{padding:12px;border-top:1px solid #e3e6ea;vertical-align:middle}tr.z td{background:#f7f8f9}.muted{color:#7a8694}.prod{display:flex;gap:14px;align-items:center}' +
      '.prod img{width:82px;height:82px;object-fit:contain;background:#fff;border:1px solid #e3e6ea;border-radius:10px}.model{font-weight:700;font-size:15px}.spec{color:#7a8694;margin-top:4px}.strong{font-weight:700}' +
      '.totwrap{display:flex;justify-content:flex-end;margin-top:16px}.tot{width:300px;background:#f4f5f7;border-radius:12px;padding:14px 18px;line-height:2}' +
      '.tot .row{display:flex;justify-content:space-between;color:#46525f}.tot .grand{border-top:1px solid #d8dde3;margin-top:6px;padding-top:8px;color:#17202a;font-size:17px;font-weight:800}' +
      '.terms{display:flex;gap:16px;margin-top:18px}.terms .card{line-height:1.75}.kv{display:flex;justify-content:space-between;gap:18px}.kv span{color:#7a8694}.sec{margin-bottom:10px}' +
      '.sig{margin-top:52px;display:flex;gap:48px}.sig>div{flex:1;border-top:1px solid #9aa5b1;padding-top:8px;color:#7a8694;font-size:12px;position:relative}' +
      '.sig .seller-sig img.sig-img{position:absolute;left:18px;bottom:14px;max-width:190px;max-height:76px;object-fit:contain;opacity:.96}' +
      '.sig .seller-sig img.stamp-img{position:absolute;left:52%;bottom:-22px;width:178px;max-height:150px;object-fit:contain;opacity:.92;transform:translateX(-50%) rotate(-4deg)}' +
      '.foot{margin-top:36px;border-top:1px solid #e3e6ea;padding-top:12px;text-align:center;color:#98a2ad;font-size:11px}</style></head><body>' +
      '<div class="top">' +
      '<div class="title"><h1>' + piEsc(PI_LABELS[piLangs(d)[0]].title) + '</h1>' +
      (piLangs(d)[1] ? '<div class="sub">' + piEsc(PI_LABELS[piLangs(d)[1]].title) + '</div>' : '') +
      '</div></div>' +
      '<div class="rule"></div><div class="rule2"></div>' +
      '<div class="meta"><span>' + piEsc(piL(d, 'piNo')) + '&nbsp; <b>' + piEsc(d.piNo) + '</b></span><span>' +
      piEsc(piL(d, 'date')) + '&nbsp; <b>' + piEsc(d.date) + '</b></span></div>' +
      '<div class="cols"><div class="card"><div class="label">' + piEsc(piL(d, 'seller', true)) + '</div><div class="name">' + piEsc(d.sellerCompany) +
      '</div><div class="lines">' + piEsc(sellerLines) + '</div></div>' +
      '<div class="card"><div class="label">' + piEsc(piL(d, 'buyer', true)) + '</div><div class="name">' + piEsc(d.buyerCompany || d.buyerName) +
      '</div><div class="lines">' + piEsc(buyerLines) + '</div></div></div>' +
      '<table><tr><th class="c">#</th><th>' + piEsc(piL(d, 'product', true)) + '</th><th class="c">' +
      piEsc(piL(d, 'size', true)) + '</th><th class="r">' + piEsc(piL(d, 'qty', true)) + '</th>' +
      '<th class="r">' + piEsc(piL(d, 'unitPrice', true)) + '</th><th class="r">' +
      piEsc(piL(d, 'amount', true)) + '</th></tr>' + rows + '</table>' +
      '<div class="totwrap"><div class="tot"><div class="row"><span>' + piEsc(piL(d, 'goods')) + '</span><span>' + piMoney(t.goods) +
      '</span></div><div class="row"><span>' + piEsc(piL(d, 'freight')) + '</span><span>' + piMoney(t.freight) +
      '</span></div><div class="row grand"><span>' + piEsc(piL(d, 'total')) + '</span><span>' + piMoney(t.total) + '</span></div></div></div>' +
      '<div class="terms"><div class="card"><div class="label">' + piEsc(piL(d, 'terms', true)) + '</div>' +
      (d.payment ? '<div class="sec"><b>' + piEsc(piL(d, 'payment')) + '</b><br>' + piEsc(d.payment) + '</div>' : '') +
      (d.delivery ? '<div class="sec"><b>' + piEsc(piL(d, 'delivery')) + '</b><br>' + piEsc(d.delivery) + '</div>' : '') +
      (d.notes ? '<div class="sec"><b>' + piEsc(piL(d, 'notes')) + '</b><br>' + piEsc(d.notes).replace(/\n/g, '<br>') + '</div>' : '') +
      '</div><div class="card"><div class="label">' + piEsc(piL(d, 'bankDetails', true)) + '</div>' + bank + '</div></div>' +
      '<div class="sig"' + ((d.stampImage && d.stampEnabled !== false) || (d.signatureImage && d.signatureEnabled !== false) ? ' style="margin-top:150px"' : '') +
      '><div class="seller-sig">' +
      (d.signatureImage && d.signatureEnabled !== false ? '<img class="sig-img" src="' + piEsc(d.signatureImage) + '">' : '') +
      (d.stampImage && d.stampEnabled !== false ? '<img class="stamp-img" src="' + piEsc(d.stampImage) + '">' : '') +
      piEsc(piL(d, 'sellerSig')) + '</div><div>' + piEsc(piL(d, 'buyerSig')) + '</div></div>' +
      '<div class="foot">' + piEsc([d.sellerCompany, sellerLines.replace(/\n/g, ' · ')].filter(Boolean).join(' · ')) + '</div>' +
      '</body></html>';
  }
  // 画布渲染 PI 页（系统字体支持俄文/中文）-> JPEG 嵌入 PDF，无外部库、不乱码
  function loadImg(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  async function renderPiPages(d) {
    migratePiContacts(d);
    // v3.6 高端版式：深墨+香槟金、卖家/买家卡片、深色表头斑马纹、 totals 高亮框
    const W = 1240, H = 1754, M = 72, CW = W - M * 2, BOTTOM = H - 104;
    const INK = '#17202a', DARK = '#1c2733', GOLD = '#c5a253', GOLD_D = '#a8843c';
    const MUTED = '#7a8694', BODY = '#46525f', LINE = '#e3e6ea', BG = '#f4f5f7', ZEBRA = '#f7f8f9';
    const t = piTotals(d);
    const imgs = [];
    for (const it of d.items || []) imgs.push(await loadImg(it.image));
    const stampImg = await loadImg(d.stampEnabled === false ? '' : d.stampImage);
    const sigImg = await loadImg(d.signatureEnabled === false ? '' : d.signatureImage);
    const pages = [];
    let c, ctx, y;
    const font = (size, bold) => {
      ctx.font = (bold ? '700 ' : '') + size + 'px Arial,"Microsoft YaHei","PingFang SC",sans-serif';
    };
    const rr = (x, yy, w, h, r) => {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, yy);
      ctx.arcTo(x + w, yy, x + w, yy + h, rad);
      ctx.arcTo(x + w, yy + h, x, yy + h, rad);
      ctx.arcTo(x, yy + h, x, yy, rad);
      ctx.arcTo(x, yy, x + w, yy, rad);
      ctx.closePath();
    };
    const wrap = (text, maxW, size, bold) => {
      font(size || 25, bold);
      const out = [];
      String(text == null ? '' : text).split('\n').forEach((para) => {
        if (!para) { out.push(''); return; }
        // 英文按词、中文/俄文长串按字兜底，避免溢出
        const tokens = para.match(/\S+\s*|\s+/g) || [para];
        let line = '';
        const pushLong = (tok) => {
          for (const ch of tok) {
            if (ctx.measureText(line + ch).width > maxW && line.trim()) {
              out.push(line.trimEnd()); line = ch === ' ' ? '' : ch;
            } else line += ch;
          }
        };
        tokens.forEach((tok) => {
          if (ctx.measureText(line + tok).width <= maxW) line += tok;
          else if (ctx.measureText(tok.trim()).width <= maxW) {
            if (line.trim()) out.push(line.trimEnd());
            line = tok.trimStart();
          } else pushLong(tok);
        });
        out.push(line.trimEnd());
      });
      return out;
    };
    // 在 (x,yy) 画多行，返回结束 y；align: left/right/center（x 为对齐锚点）
    const drawLines = (lines, x, yy, size, lh, color, bold, align) => {
      font(size, bold); ctx.fillStyle = color || INK; ctx.textAlign = align || 'left';
      lines.forEach((line) => { ctx.fillText(line, x, yy); yy += lh; });
      ctx.textAlign = 'left';
      return yy;
    };
    const spaced = (s) => String(s || '').split('').join(' '); // 标题字距
    const newPage = (mini) => {
      c = document.createElement('canvas'); c.width = W; c.height = H;
      ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      pages.push(c); y = M;
      if (mini) {
        font(24, true); ctx.fillStyle = INK;
        ctx.fillText(d.sellerCompany || '', M, y);
        font(21, false); ctx.fillStyle = MUTED; ctx.textAlign = 'right';
        ctx.fillText(PI_LABELS[piLangs(d)[0]].title + ' · ' + (d.piNo || ''), W - M, y + 2);
        ctx.textAlign = 'left';
        ctx.fillStyle = GOLD; ctx.fillRect(M, y + 42, CW, 3);
        y += 72;
      }
    };
    const ensure = (need) => { if (y + need > BOTTOM) newPage(true); };

    // ---------- 页眉 ----------
    newPage(false);
    // 页眉不再重复公司名/联系方式（下方卖家卡片已有）；主标题与双语副标题水平居中
    ctx.textAlign = 'center';
    font(41, true); ctx.fillStyle = INK;
    ctx.fillText(spaced(PI_LABELS[piLangs(d)[0]].title), W / 2, y);
    if (piLangs(d)[1]) {
      font(19, false); ctx.fillStyle = MUTED;
      ctx.fillText(spaced(PI_LABELS[piLangs(d)[1]].title), W / 2, y + 54);
    }
    ctx.textAlign = 'left';
    y += piLangs(d)[1] ? 96 : 72;
    ctx.fillStyle = GOLD; ctx.fillRect(M, y, CW, 3);
    ctx.fillStyle = DARK; ctx.fillRect(M, y + 7, CW, 1.5);
    y += 28;
    font(21, false); ctx.fillStyle = MUTED;
    const piNoLabel = piL(d, 'piNo');
    ctx.fillText(piNoLabel, M, y);
    const piNoLabelW = ctx.measureText(piNoLabel).width;
    font(22, true); ctx.fillStyle = INK;
    ctx.fillText(d.piNo || '', M + piNoLabelW + 14, y - 1);
    const dateVal = d.date || '';
    font(22, true);
    const dw = ctx.measureText(dateVal).width;
    ctx.fillText(dateVal, W - M - dw, y - 1);
    font(21, false); ctx.fillStyle = MUTED; ctx.textAlign = 'right';
    ctx.fillText(piL(d, 'date'), W - M - dw - 16, y);
    ctx.textAlign = 'left';
    y += 48;

    // ---------- 卖家 / 买家卡片 ----------
    const gap = 20, cardW = (CW - gap) / 2, pad = 26;
    const sellerBody = piContactLines(d, 'seller').join('\n');
    const buyerBody = [d.buyerName && d.buyerCompany ? d.buyerName : '',
      d.buyerCountry ? piL(d, 'country') + ': ' + d.buyerCountry : '']
      .concat(piContactLines(d, 'buyer')).filter(Boolean).join('\n');
    const cardData = [
      { label: piL(d, 'seller', true), name: d.sellerCompany || '', body: sellerBody },
      { label: piL(d, 'buyer', true), name: d.buyerCompany || d.buyerName || '', body: buyerBody },
    ].map((cd) => {
      const nameLines = wrap(cd.name, cardW - pad * 2, 28, true);
      const bodyLines = cd.body ? wrap(cd.body, cardW - pad * 2, 23, false) : [];
      const h = pad + 24 + 12 + nameLines.length * 35 + (bodyLines.length ? 6 + bodyLines.length * 31 : 0) + pad - 6;
      return Object.assign(cd, { nameLines, bodyLines, h });
    });
    const cardH = Math.max.apply(null, cardData.map((cd) => cd.h));
    cardData.forEach((cd, i) => {
      const x = M + i * (cardW + gap);
      ctx.fillStyle = BG; rr(x, y, cardW, cardH, 16); ctx.fill();
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; rr(x, y, cardW, cardH, 16); ctx.stroke();
      ctx.save(); rr(x, y, cardW, cardH, 16); ctx.clip();
      ctx.fillStyle = GOLD; ctx.fillRect(x, y + 22, 4, 34); ctx.restore();
      let cy = y + pad;
      let labSize = 18; font(labSize, true);
      while (labSize > 12 && ctx.measureText(spaced(cd.label)).width > cardW - pad * 2) {
        labSize -= 1; font(labSize, true);
      }
      ctx.fillStyle = GOLD_D;
      ctx.fillText(spaced(cd.label), x + pad, cy);
      cy += 36;
      cy = drawLines(cd.nameLines, x + pad, cy, 28, 35, INK, true);
      if (cd.bodyLines.length) drawLines(cd.bodyLines, x + pad, cy + 6, 23, 31, BODY);
    });
    y += cardH + 28;

    // ---------- 产品表 ----------
    const cols = [44, 472, 150, 90, 170, 170];
    const heads = [
      { s: '#', a: 'center' }, { s: piL(d, 'product', true), a: 'left' },
      { s: piL(d, 'size', true), a: 'center' }, { s: piL(d, 'qty', true), a: 'right' },
      { s: piL(d, 'unitPrice', true), a: 'right' }, { s: piL(d, 'amount', true), a: 'right' },
    ];
    const colX = [];
    { let x = M; cols.forEach((w) => { colX.push(x); x += w; }); }
    const drawHead = () => {
      ctx.fillStyle = DARK;
      ctx.beginPath();
      ctx.moveTo(M, y + 14); ctx.arcTo(M, y, M + 14, y, 14);
      ctx.lineTo(W - M - 14, y); ctx.arcTo(W - M, y, W - M, y + 14, 14);
      ctx.lineTo(W - M, y + 54); ctx.lineTo(M, y + 54); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff';
      heads.forEach((h, i) => {
        let hs = 19; font(hs, true);
        while (hs > 11 && ctx.measureText(h.s).width > cols[i] - 24) { hs -= 1; font(hs, true); }
        if (h.a === 'right') { ctx.textAlign = 'right'; ctx.fillText(h.s, colX[i] + cols[i] - 16, y + 17); }
        else if (h.a === 'center') { ctx.textAlign = 'center'; ctx.fillText(h.s, colX[i] + cols[i] / 2, y + 17); }
        else { ctx.textAlign = 'left'; ctx.fillText(h.s, colX[i] + 16, y + 17); }
      });
      ctx.textAlign = 'left';
      y += 54;
    };
    drawHead();
    const items = d.items && d.items.length ? d.items : [{}];
    items.forEach((it, i) => {
      const img = imgs[i];
      const textW = cols[1] - (img ? 158 : 32);
      const modelLines = wrap(it.model || '', textW, 27, true);
      const specLines = it.spec ? wrap(it.spec, textW, 22, false) : [];
      const sizeLines = wrap(it.size || '', cols[2] - 20, 23, false);
      const rowH = Math.max(img ? 132 : 76,
        22 + modelLines.length * 34 + (specLines.length ? 4 + specLines.length * 29 : 0) + 16,
        22 + sizeLines.length * 30 + 16);
      if (y + rowH > BOTTOM) { newPage(true); drawHead(); }
      if (i % 2 === 1) { ctx.fillStyle = ZEBRA; ctx.fillRect(M, y, CW, rowH); }
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.5;
      ctx.strokeRect(M, y, CW, rowH);
      cols.forEach((w, ci) => {
        if (!ci) return;
        ctx.beginPath(); ctx.moveTo(colX[ci], y); ctx.lineTo(colX[ci], y + rowH); ctx.stroke();
      });
      font(23, false); ctx.fillStyle = MUTED; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), colX[0] + cols[0] / 2, y + 20);
      ctx.textAlign = 'left';
      let tx = colX[1] + 16;
      if (img) {
        const box = 108, bx = tx, byy = y + (rowH - box) / 2;
        ctx.fillStyle = '#fff'; rr(bx, byy, box, box, 12); ctx.fill();
        ctx.strokeStyle = LINE; rr(bx, byy, box, box, 12); ctx.stroke();
        ctx.save(); rr(bx, byy, box, box, 12); ctx.clip();
        const s = Math.min(box / img.width, box / img.height);
        ctx.drawImage(img, bx + (box - img.width * s) / 2, byy + (box - img.height * s) / 2,
          img.width * s, img.height * s);
        ctx.restore();
        tx += box + 18;
      }
      let ty = y + 20;
      ty = drawLines(modelLines, tx, ty, 27, 34, INK, true);
      if (specLines.length) drawLines(specLines, tx, ty + 4, 22, 29, MUTED);
      drawLines(sizeLines, colX[2] + cols[2] / 2, y + 20, 23, 30, BODY, false, 'center');
      font(24, false); ctx.fillStyle = BODY; ctx.textAlign = 'right';
      ctx.fillText(String(it.qty == null ? '' : it.qty), colX[3] + cols[3] - 16, y + 20);
      ctx.fillText(piMoney(it.price).replace('USD ', '$ '), colX[4] + cols[4] - 16, y + 20);
      font(24, true); ctx.fillStyle = INK;
      ctx.fillText(piMoney(piNum(it.qty) * piNum(it.price)).replace('USD ', '$ '), colX[5] + cols[5] - 16, y + 20);
      ctx.textAlign = 'left';
      y += rowH;
    });

    // ---------- 合计框 ----------
    ensure(196);
    y += 22;
    const totW = 500, totX = W - M - totW, totH = 158;
    ctx.fillStyle = BG; rr(totX, y, totW, totH, 16); ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; rr(totX, y, totW, totH, 16); ctx.stroke();
    const totRow = (label, val, yy, size, bold, color) => {
      font(size, bold); ctx.fillStyle = color;
      ctx.fillText(label, totX + 26, yy);
      ctx.textAlign = 'right'; ctx.fillText(val, totX + totW - 26, yy); ctx.textAlign = 'left';
    };
    totRow(piL(d, 'goods'), piMoney(t.goods), y + 22, 23, false, BODY);
    totRow(piL(d, 'freight'), piMoney(t.freight), y + 58, 23, false, BODY);
    ctx.strokeStyle = '#d8dde3'; ctx.beginPath();
    ctx.moveTo(totX + 26, y + 98); ctx.lineTo(totX + totW - 26, y + 98); ctx.stroke();
    ctx.save(); rr(totX, y, totW, totH, 16); ctx.clip();
    ctx.fillStyle = GOLD; ctx.fillRect(totX, y + 112, 4, 32); ctx.restore();
    totRow(piL(d, 'total'), piMoney(t.total), y + 114, 27, true, INK);
    y += totH + 30;

    // ---------- 条款 / 银行 两栏框 ----------
    const bank = [[piL(d, 'beneficiary'), d.bankBeneficiary], [piL(d, 'bank'), d.bankName],
      [piL(d, 'account'), d.bankAccount], ['SWIFT', d.bankSwift]].filter((x) => x[1]);
    const termSecs = [];
    if (d.payment) termSecs.push([piL(d, 'payment'), d.payment]);
    if (d.delivery) termSecs.push([piL(d, 'delivery'), d.delivery]);
    if (d.notes) termSecs.push([piL(d, 'notes'), d.notes]);
    if (termSecs.length || bank.length) {
      const innerW = cardW - pad * 2;
      const leftBlocks = termSecs.map(([k, v]) => ({ k, lines: wrap(v, innerW, 23, false) }));
      const rightBlocks = bank.map(([k, v]) => ({ k, lines: wrap(v, innerW, 23, true) }));
      const blockH = (blocks) => blocks.reduce((s, b) => s + 30 + b.lines.length * 31 + 14, 0);
      const boxH = pad + 30 + Math.max(blockH(leftBlocks), blockH(rightBlocks), 40) + 8;
      ensure(boxH + 10);
      const drawBox = (x, label, blocks) => {
        ctx.fillStyle = BG; rr(x, y, cardW, boxH, 16); ctx.fill();
        ctx.strokeStyle = LINE; ctx.lineWidth = 1.5; rr(x, y, cardW, boxH, 16); ctx.stroke();
        let cy = y + pad;
        let bs = 18; font(bs, true);
        while (bs > 11 && ctx.measureText(spaced(label)).width > cardW - pad * 2) { bs -= 1; font(bs, true); }
        ctx.fillStyle = GOLD_D;
        ctx.fillText(spaced(label), x + pad, cy);
        cy += 38;
        blocks.forEach((b) => {
          font(21, true); ctx.fillStyle = INK;
          ctx.fillText(b.k, x + pad, cy);
          cy = drawLines(b.lines, x + pad, cy + 30, 23, 31, BODY) + 14;
        });
      };
      drawBox(M, piL(d, 'terms', true), leftBlocks);
      drawBox(M + cardW + gap, piL(d, 'bankDetails', true), rightBlocks);
      y += boxH + 26;
    }

    // ---------- 签字（+合同章） ----------
    ensure(stampImg || sigImg ? 330 : 118);
    y += stampImg || sigImg ? 208 : 46;
    ctx.strokeStyle = '#9aa5b1'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(M, y); ctx.lineTo(M + cardW, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(M + cardW + gap, y); ctx.lineTo(W - M, y); ctx.stroke();
    font(20, false); ctx.fillStyle = MUTED;
    ctx.fillText(piL(d, 'sellerSig'), M, y + 12);
    ctx.fillText(piL(d, 'buyerSig'), M + cardW + gap, y + 12);
    if (sigImg) {
      // 签字落在卖家签字线上（左半），底边压线
      const s = Math.min(320 / sigImg.width, 118 / sigImg.height);
      const w = sigImg.width * s, h = sigImg.height * s;
      ctx.save(); ctx.globalAlpha = 0.96;
      ctx.drawImage(sigImg, M + 26, y - h + 8, w, h);
      ctx.restore();
    }
    if (stampImg) {
      // 合同章盖在卖家签字处右半，微倾斜、压过签字线，像真盖章
      const s = Math.min(300 / stampImg.width, 216 / stampImg.height);
      const w = stampImg.width * s, h = stampImg.height * s;
      const cx = M + cardW * 0.68, cy = y - h / 2 + 34;
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.translate(cx, cy); ctx.rotate(-4 * Math.PI / 180);
      ctx.drawImage(stampImg, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    // ---------- 页脚（每页） ----------
    pages.forEach((pg, i) => {
      const pctx = pg.getContext('2d');
      pctx.textBaseline = 'top';
      pctx.strokeStyle = LINE; pctx.lineWidth = 1.5;
      pctx.beginPath(); pctx.moveTo(M, H - 72); pctx.lineTo(W - M, H - 72); pctx.stroke();
      pctx.font = '19px Arial,"Microsoft YaHei",sans-serif'; pctx.fillStyle = '#98a2ad';
      let foot = [d.sellerCompany].concat(piContactLines(d, 'seller'))
        .filter(Boolean).join(' · ');
      const pageLabel = (d.piNo || '') + '   ·   ' + (i + 1) + ' / ' + pages.length;
      const footMaxW = CW - pctx.measureText(pageLabel).width - 28;
      if (pctx.measureText(foot).width > footMaxW) {
        while (foot && pctx.measureText(foot + '…').width > footMaxW) foot = foot.slice(0, -1);
        foot += '…';
      }
      pctx.textAlign = 'left';
      pctx.fillText(foot, M, H - 56);
      pctx.textAlign = 'right';
      pctx.fillText(pageLabel, W - M, H - 56);
      pctx.textAlign = 'left';
    });
    return pages;
  }
  function buildPdfFromJpegs(jpegs, W, H) {
    // 最小 PDF：每页一张整页 JPEG（DCTDecode），xref 偏移逐字节计算
    const enc = new TextEncoder();
    const parts = []; let len = 0;
    const push = (u8) => { parts.push(u8); len += u8.length; };
    const pushStr = (s) => push(enc.encode(s));
    pushStr('%PDF-1.4\n');
    const offsets = [];
    const obj = (n, body) => { offsets[n] = len; pushStr(n + ' 0 obj\n'); body(); pushStr('\nendobj\n'); };
    const pageIds = jpegs.map((_, i) => 3 + i * 3);
    obj(1, () => pushStr('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => pushStr('<< /Type /Pages /Kids [' + pageIds.map((id) => id + ' 0 R').join(' ') +
      '] /Count ' + jpegs.length + ' >>'));
    jpegs.forEach((jpg, i) => {
      const pageId = pageIds[i], contentId = pageId + 1, imgId = pageId + 2;
      obj(pageId, () => pushStr('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
        '/Resources << /XObject << /Im0 ' + imgId + ' 0 R >> >> /Contents ' + contentId + ' 0 R >>'));
      const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
      obj(contentId, () => pushStr('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'));
      obj(imgId, () => {
        pushStr('<< /Type /XObject /Subtype /Image /Width ' + W + ' /Height ' + H +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n');
        push(jpg);
        pushStr('\nendstream');
      });
    });
    const xrefAt = len;
    const count = 3 + jpegs.length * 3;
    pushStr('xref\n0 ' + count + '\n0000000000 65535 f \n');
    for (let n = 1; n < count; n++) pushStr(String(offsets[n]).padStart(10, '0') + ' 00000 n \n');
    pushStr('trailer\n<< /Size ' + count + ' /Root 1 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF');
    const out = new Uint8Array(len);
    let at = 0;
    parts.forEach((p) => { out.set(p, at); at += p.length; });
    return new Blob([out], { type: 'application/pdf' });
  }
  async function downloadPiPdf(bar, d) {
    const pages = await renderPiPages(d);
    const jpegs = [];
    for (const c of pages) {
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
      jpegs.push(new Uint8Array(await blob.arrayBuffer()));
    }
    const pdf = buildPdfFromJpegs(jpegs, pages[0].width, pages[0].height);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(pdf);
    a.download = (d.piNo || 'PI') + '.pdf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function savePi(bar, d, silent) {
    migratePiContacts(d);
    await ensurePiData();
    // 卖家/银行/付款/交期存为模板，下次打开自动带出
    ['sellerCompany', 'sellerPhone', 'sellerWhatsApp', 'sellerEmail', 'sellerAddress',
     'bankBeneficiary', 'bankName', 'bankAccount',
     'bankSwift', 'payment', 'delivery', 'lang', 'summaryLang'].forEach((k) => { dfyPiSettings[k] = d[k] || ''; });
    // 合同章/签字：开关记为偏好；图只在有图时更新，关掉开关不删图
    dfyPiSettings.stampEnabled = d.stampEnabled !== false;
    dfyPiSettings.signatureEnabled = d.signatureEnabled !== false;
    if (d.stampImage) dfyPiSettings.stampImage = d.stampImage;
    if (d.signatureImage) dfyPiSettings.signatureImage = d.signatureImage;
    const today = piToday().replace(/-/g, '');
    const m = String(d.piNo || '').match(/-(\d+)$/);
    if (m && String(d.piNo).includes(today)) {
      dfyPiSettings.seqDate = today;
      dfyPiSettings.seq = Math.max(+dfyPiSettings.seq || 0, +m[1]);
    }
    dfyStore.save('dfyPiSettingsV1', dfyPiSettings);
    const t = piTotals(d);
    const histData = Object.assign({}, d);
    delete histData.stampImage; delete histData.signatureImage; // 图存模板，历史只记开关
    const entry = { id: Date.now(), piNo: d.piNo, date: d.date,
      buyerCompany: d.buyerCompany || d.buyerName || '', total: t.total, data: histData };
    const dup = dfyPiHistory.findIndex((h) => h.piNo && h.piNo === d.piNo);
    if (dup >= 0) dfyPiHistory[dup] = entry; else dfyPiHistory.unshift(entry);
    dfyPiHistory = dfyPiHistory.slice(0, 50);
    dfyStore.save('dfyPiHistoryV1', dfyPiHistory);
    if (!silent) showToast(bar, 'PI 已保存到历史');
  }
  function validatePi(bar, d) {
    if (!d.buyerCompany && !d.buyerName) { showToast(bar, '先填买家公司/姓名'); return false; }
    const bad = (d.items || []).some((it) => !it.model || !(piNum(it.qty) > 0) || !(piNum(it.price) > 0));
    if (bad) { showToast(bar, '产品型号、数量、单价都要填'); return false; }
    return true;
  }
  function renderPiHistory(bar) {
    const box = document.querySelector('#dfy-pi .dfy-pi-history');
    if (!box) return;
    box.textContent = '';
    if (!dfyPiHistory || !dfyPiHistory.length) {
      const e = document.createElement('div');
      e.className = 'dfy-p-empty'; e.textContent = '还没有历史 PI，生成或保存后会出现在这里';
      e.style.cssText = 'padding:18px;text-align:center;color:var(--dfy-p-sub);font-size:12px;';
      box.appendChild(e); return;
    }
    dfyPiHistory.forEach((h, i) => {
      const item = document.createElement('div'); item.className = 'dfy-pi-hitem';
      const main = document.createElement('div'); main.className = 'dfy-pi-hmain';
      const name = document.createElement('div'); name.className = 'dfy-pi-hname';
      name.textContent = (h.piNo || 'PI') + ' · ' + (h.buyerCompany || '');
      const sub = document.createElement('div'); sub.className = 'dfy-pi-hsub';
      sub.textContent = (h.date || '') + ' · ' + piMoney(h.total);
      main.append(name, sub);
      const load = document.createElement('button');
      load.type = 'button'; load.textContent = '打开/编辑';
      load.onclick = () => {
        document.getElementById('dfy-pi').classList.remove('dfy-pi-hist');
        fillPiForm(JSON.parse(JSON.stringify(h.data)));
        showToast(bar, '已载入，可修改后重新生成');
      };
      const del = document.createElement('button');
      del.type = 'button'; del.textContent = '删除';
      del.onclick = () => {
        if (!confirm('删除历史 PI「' + (h.piNo || '') + '」？')) return;
        dfyPiHistory.splice(i, 1);
        dfyStore.save('dfyPiHistoryV1', dfyPiHistory);
        renderPiHistory(bar);
      };
      item.append(main, load, del);
      box.appendChild(item);
    });
  }
  function positionPiPanel() {
    const panel = document.getElementById('dfy-pi');
    const bar = document.getElementById('dfy-toolbar');
    if (!panel || !bar || !panel.classList.contains('dfy-show')) return;
    dfyPositionPanelNearBar(panel, bar);
  }
  function ensurePiPanel(bar) {
    let panel = document.getElementById('dfy-pi');
    if (panel) return panel;
    ensureStyle();
    panel = document.createElement('div');
    panel.id = 'dfy-pi';
    const head = document.createElement('div'); head.className = 'dfy-pi-head';
    const title = document.createElement('span'); title.className = 'dfy-pi-title';
    title.textContent = '自动 PI（形式发票）';
    const histBtn = document.createElement('button');
    histBtn.type = 'button'; histBtn.textContent = '历史';
    histBtn.onclick = async () => {
      await ensurePiData();
      const on = panel.classList.toggle('dfy-pi-hist');
      histBtn.textContent = on ? '返回表单' : '历史';
      if (on) renderPiHistory(bar);
    };
    const newBtn = document.createElement('button');
    newBtn.type = 'button'; newBtn.textContent = '新建';
    newBtn.onclick = async () => {
      await ensurePiData();
      panel.classList.remove('dfy-pi-hist'); histBtn.textContent = '历史';
      fillPiForm(Object.assign({}, dfyPiSettings, {
        lang: collectPi().lang || dfyPiSettings.lang,
        piNo: piNextNo(), date: piToday(), buyerName: '', buyerCompany: '',
        buyerCountry: '', buyerPhone: '', buyerWhatsApp: '', buyerEmail: '', buyerAddress: '', freight: '', notes: '',
        items: [{ model: '', spec: '', size: '', qty: '', price: '', image: '' }],
      }));
    };
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'dfy-pi-close'; close.textContent = '✕';
    close.title = '关闭 PI 面板（也可点面板外或按 Esc）';
    close.onclick = (ev) => { ev.stopPropagation(); togglePiPanel(bar, false); };
    head.append(title, histBtn, newBtn, close);
    const scroll = document.createElement('div'); scroll.className = 'dfy-pi-scroll';
    const sec = (t) => { const s = document.createElement('div'); s.className = 'dfy-pi-sec'; s.textContent = t; return s; };
    const grid = (...els) => { const g = document.createElement('div'); g.className = 'dfy-pi-grid'; g.append(...els); return g; };
    const freightF = piField('运费 Freight (USD)', 'freight', { type: 'number', min: '0', step: 'any', placeholder: '0' });
    freightF.querySelector('input').oninput = updatePiTotals;
    const itemsBox = document.createElement('div'); itemsBox.className = 'dfy-pi-items';
    const addItem = document.createElement('button');
    addItem.type = 'button'; addItem.className = 'dfy-pi-additem'; addItem.textContent = '＋加一行产品';
    addItem.onclick = () => {
      const d = collectPi();
      d.items.push({ model: '', spec: '', size: '', qty: '', price: '', image: '' });
      renderPiItems(bar, d.items);
    };
    const totals = document.createElement('div'); totals.className = 'dfy-pi-totals';
    totals.innerHTML = '<span>货款 <b class="dfy-pi-goods">USD 0.00</b></span>' +
      '<span>运费 <b class="dfy-pi-freight-v">USD 0.00</b></span>' +
      '<span>总价 <b class="dfy-pi-total-v">USD 0.00</b></span>';
    scroll.append(
      sec('单号与日期'),
      grid(piField('PI 编号（自动生成，可改）', 'piNo'), piField('日期', 'date', { type: 'date' })),
      sec('卖家 Seller（填一次自动记住）'),
      grid(piField('公司名', 'sellerCompany', { wide: true, placeholder: 'Your Company Co., Ltd.' }),
        piField('电话 Phone', 'sellerPhone', { type: 'tel', placeholder: '+86 ...' }),
        piField('WhatsApp（可填，自动记住）', 'sellerWhatsApp', { type: 'tel', placeholder: '填 WhatsApp 号码，可空' }),
        piField('邮箱 Email（可填，自动记住）', 'sellerEmail', { type: 'email', placeholder: '填邮箱地址，可空' }),
        piField('地址 Address', 'sellerAddress', { wide: true, area: true, rows: 2 })),
      sec('买家 Buyer'),
      grid(piField('买家姓名', 'buyerName'), piField('买家公司', 'buyerCompany'),
        piField('国家', 'buyerCountry'), piField('电话 Phone', 'buyerPhone', { type: 'tel' }),
        piField('WhatsApp（可填）', 'buyerWhatsApp', { type: 'tel', placeholder: '填买家 WhatsApp，可空' }),
        piField('邮箱 Email（可填）', 'buyerEmail', { type: 'email', placeholder: '填买家邮箱，可空' }),
        piField('地址 Address', 'buyerAddress', { wide: true, area: true, rows: 2 })),
      sec('产品 Products（可加产品图）'), itemsBox, addItem,
      sec('费用与条款'),
      grid(freightF, piField('交货期 Delivery', 'delivery', { placeholder: '如：20 days after deposit' }),
        piField('付款方式 Payment Terms', 'payment', { wide: true, placeholder: '如：30% deposit, 70% before shipment' })),
      totals,
      sec('银行 Bank（自己填，本地保存，不预填）'),
      grid(piField('收款人 Beneficiary', 'bankBeneficiary'), piField('银行 Bank', 'bankName'),
        piField('账号 Account No.', 'bankAccount'), piField('SWIFT', 'bankSwift')),
      sec('合同章 Contract Stamp（上传一次自动记住）'),
      piSealField(bar, 'stamp'),
      sec('卖家签字 Seller Signature（上传或手写，自动记住）'),
      piSealField(bar, 'signature'),
      sec('备注 Notes'),
      grid(piField('备注', 'notes', { wide: true, area: true, rows: 2 })),
    );
    const history = document.createElement('div'); history.className = 'dfy-pi-history';
    const actions = document.createElement('div'); actions.className = 'dfy-pi-actions';
    const mkAct = (label, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.className = cls; b.onclick = fn;
      return b;
    };
    actions.append(
      mkAct('⬇ 生成 PI PDF', 'dfy-pi-primary', async () => {
        const d = collectPi();
        if (!validatePi(bar, d)) return;
        try {
          await downloadPiPdf(bar, d);
          await savePi(bar, d, true);
          showToast(bar, 'PI PDF 已下载，记得在 WhatsApp 里发给客户');
        } catch (e) { showToast(bar, 'PDF 生成失败，试试「打印/另存」'); }
      }),
      piLangQuick(),
      mkAct('打印/另存', 'dfy-pi-ghost dfy-pi-print', async () => {
        const d = collectPi();
        if (!validatePi(bar, d)) return;
        const w = window.open('', '_blank');
        if (!w) { showToast(bar, '打印窗口被浏览器拦了，允许弹窗后再试'); return; }
        w.document.write(piHtml(d));
        w.document.close();
        await savePi(bar, d, true);
        setTimeout(() => { try { w.focus(); w.print(); } catch (e) { /* ignore */ } }, 350);
      }),
      mkAct('摘要填入', 'dfy-pi-ghost dfy-pi-summary-btn', async () => {
        const d = collectPi();
        if (!validatePi(bar, d)) return;
        const el = getComposer();
        if (!el) { showToast(bar, '先打开一个聊天'); return; }
        const langName = PI_LANG_NAMES[piSummaryLang(d)] || '俄文';
        if (await setComposerText(el, piSummary(d))) {
          await savePi(bar, d, true);
          togglePiPanel(bar, false);
          showToast(bar, langName + '摘要已填入，检查后点发送');
          el.focus();
        } else showToast(bar, '没写进输入框，请重试');
      }),
      piSummaryLangQuick(),
      mkAct('保存草稿', 'dfy-pi-ghost dfy-pi-save-draft', async () => { await savePi(bar, collectPi(), false); }),
    );
    panel.append(head, scroll, history, actions);
    document.body.appendChild(panel);
    if (!panel.dataset.dfyCloseBound) {
      panel.dataset.dfyCloseBound = '1';
      const onPiDown = (ev) => {
        // v5.0.7 代际守卫：旧版残留监听发现新版接管就自注销，绝不再关新面板
        if (!dfyAlive() || !panel.classList.contains('dfy-show')) return;
        const t = ev.target;
        if (t && t.closest && (t.closest('#dfy-pi') || t.closest('.dfy-pi-btn') || t.closest('.dfy-pi-lang-menu') || t.closest('.dfy-sig-pad-mask'))) return;
        togglePiPanel(bar, false);
      };
      document.addEventListener('pointerdown', onPiDown, true);
      const onPiKey = (ev) => {
        if (!dfyAlive() || ev.key !== 'Escape' || !panel.classList.contains('dfy-show')) return;
        ev.preventDefault(); ev.stopPropagation();
        togglePiPanel(bar, false);
      };
      document.addEventListener('keydown', onPiKey, true);
      dfyOnDispose(() => {
        document.removeEventListener('pointerdown', onPiDown, true);
        document.removeEventListener('keydown', onPiKey, true);
      });
    }
    return panel;
  }
  async function togglePiPanel(bar, force) {
    const panel = ensurePiPanel(bar);
    const show = force !== undefined ? force : !panel.classList.contains('dfy-show');
    panel.classList.toggle('dfy-show', show);
    const btn = bar.querySelector('.dfy-pi-btn');
    if (btn) btn.classList.toggle('dfy-open', show);
    if (show) {
      togglePhrasePanel(bar, false);
      toggleCustomerPanel(bar, false);
      await ensurePiData();
      if (!panel.dataset.dfyFilled) {
        panel.dataset.dfyFilled = '1';
        fillPiForm(Object.assign({}, dfyPiSettings, {
          piNo: piNextNo(), date: piToday(),
          items: [{ model: '', spec: '', size: '', qty: '', price: '', image: '' }],
        }));
      }
      paintPiSeals();
      positionPiPanel();
    }
  }

  // ---------- 6) 客户卡 + 跟进提醒 v5.2 ----------
  // 每个聊天一张卡：国家/语言/类型/数量/尺寸/型号/预算/阶段/下一步/备注/
  // 最近联系/下次跟进/时间线，只存 chrome.storage.local，不上传、不自动发消息。
  // 客户唯一键优先用消息 data-id 里的 JID（手机号@c.us / 群@g.us），同名不串卡；
  // 拿不到 JID 时退到标题键并在面板明确提示核对。提醒只在 WhatsApp 网页打开时
  // 用工具栏徽标 + 一次性 toast，不加新权限、不轮询客户消息；网页关着不提醒。
  const DFY_CUST_STAGES = ['新询盘', '已发目录', '已报价', '谈判中', '待付款', '生产中', '已发货', '已成交', '暂缓'];
  const DFY_CUST_TYPES = ['未确认', '批发', '零售'];
  const DFY_DIAL_CODES = [
    ['998', '乌兹别克斯坦'], ['996', '吉尔吉斯斯坦'], ['992', '塔吉克斯坦'],
    ['993', '土库曼斯坦'], ['994', '阿塞拜疆'], ['995', '格鲁吉亚'],
    ['374', '亚美尼亚'], ['380', '乌克兰'], ['375', '白俄罗斯'],
    ['971', '阿联酋'], ['966', '沙特阿拉伯'], ['974', '卡塔尔'], ['965', '科威特'],
    ['968', '阿曼'], ['964', '伊拉克'], ['972', '以色列'], ['234', '尼日利亚'],
    ['233', '加纳'], ['254', '肯尼亚'], ['255', '坦桑尼亚'], ['256', '乌干达'],
    ['212', '摩洛哥'], ['213', '阿尔及利亚'], ['216', '突尼斯'], ['20', '埃及'],
    ['27', '南非'], ['86', '中国'], ['90', '土耳其'], ['98', '伊朗'], ['92', '巴基斯坦'],
    ['91', '印度'], ['63', '菲律宾'], ['84', '越南'], ['66', '泰国'], ['60', '马来西亚'],
    ['62', '印度尼西亚'], ['44', '英国'], ['49', '德国'], ['33', '法国'], ['34', '西班牙'],
    ['39', '意大利'], ['48', '波兰'], ['7', '俄罗斯/哈萨克斯坦'], ['1', '美国/加拿大'],
  ];
  let dfyCustomers = null;      // {key: card}，null=未加载
  let dfyCustCurrent = null;    // 当前聊天身份 {key,jid,phone,isGroup,title,subtitle,weak}
  let dfyCustEditingKey = '';   // 面板正在编辑的卡 key
  let dfyCustView = 'current';  // current | list | due
  let dfyCustFilter = 'all';    // all | today | overdue
  let dfyCustSearch = '';
  let dfyCustDrafts = {};       // 未保存草稿按 key 暂存，切换聊天不丢
  let dfyPaintLang = null;      // 工具栏语种标签重绘（ensureToolbar 赋值）
  let dfyCustScanBusy = false;

  function custParseJid(raw) {
    const m = String(raw || '').match(/(\d[\d-]{4,29})@(c\.us|s\.whatsapp\.net|g\.us|lid)(?![a-z])/);
    if (!m) return null;
    const isGroup = m[2] === 'g.us';
    return { jid: m[1] + '@' + m[2], phone: isGroup ? '' : m[1].replace(/\D/g, ''), isGroup };
  }
  function custCountryOf(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.length < 7) return '';
    let best = '';
    for (const [code, name] of DFY_DIAL_CODES) {
      if (digits.startsWith(code) && code.length > best.length) best = code, custCountryOf._n = name;
    }
    return best ? custCountryOf._n : '';
  }
  function custIdentityFromDom() {
    const main = document.querySelector('#main');
    if (!main) return null;
    const header = main.querySelector('header');
    let title = '', subtitle = '';
    if (header) {
      const spans = [...header.querySelectorAll('span[title]')]
        .map((s) => (s.getAttribute('title') || '').trim()).filter(Boolean);
      title = spans[0] || '';
      const lines = (header.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean);
      if (!title) title = lines[0] || '';
      subtitle = lines.find((l) => l !== title) || '';
    }
    // 消息 data-id 形如 false_998901234567@c.us_3EB0… / 群 …@g.us_…，取出现最多的 JID
    const counts = new Map();
    const idEls = main.querySelectorAll('[data-id]');
    for (let i = 0; i < idEls.length && i < 160; i++) {
      const p = custParseJid(idEls[i].getAttribute('data-id'));
      if (p) counts.set(p.jid, (counts.get(p.jid) || 0) + 1);
    }
    let bestJid = '', bestN = 0;
    counts.forEach((n, jid) => { if (n > bestN) { bestN = n; bestJid = jid; } });
    if (bestJid) {
      const p = custParseJid(bestJid);
      return {
        key: 'jid:' + p.jid, jid: p.jid, phone: p.phone, isGroup: p.isGroup,
        title: title || (p.isGroup ? '群聊' : '+' + p.phone), subtitle, weak: false,
      };
    }
    if (!title) return null;
    // 标题本身是号码时按号码建键（稳定）；否则只能按名字，面板会提示同名核对
    const titleDigits = title.replace(/[^\d]/g, '');
    if (/^\+?[\d\s\-()]+$/.test(title) && titleDigits.length >= 7) {
      return {
        key: 'phone:' + titleDigits, jid: '', phone: titleDigits, isGroup: false,
        title, subtitle, weak: false,
      };
    }
    const isGroup = subtitle.includes(',') && subtitle.length > 14;
    return {
      key: 'name:' + (isGroup ? 'g:' : '') + title.toLowerCase(),
      jid: '', phone: '', isGroup, title, subtitle, weak: true,
    };
  }
  async function ensureCustomers() {
    if (dfyCustomers) return dfyCustomers;
    const saved = await dfyStore.load('dfyCustomersV1');
    dfyCustomers = (saved && saved.cards && typeof saved.cards === 'object' && !Array.isArray(saved.cards))
      ? saved.cards : {};
    return dfyCustomers;
  }
  function saveCustomers() {
    dfyStore.save('dfyCustomersV1', { version: 1, cards: dfyCustomers || {} });
    paintCustBadge();
  }
  function custBlank(identity) {
    const country = identity && identity.phone ? custCountryOf(identity.phone) : '';
    return {
      key: identity ? identity.key : '', jid: identity ? identity.jid : '',
      phone: identity ? identity.phone : '', isGroup: !!(identity && identity.isGroup),
      weak: !!(identity && identity.weak),
      name: identity ? identity.title : '', country: country ? country + '（区号推断）' : '',
      city: '', lang: '', type: '未确认', qty: '', size: '', model: '', budget: '',
      stage: '新询盘', nextStep: '', notes: '', lastContactAt: 0, followAt: 0,
      timeline: [], createdAt: 0, updatedAt: 0,
    };
  }
  function custSanitize(raw, key) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const s = (v, max) => String(v == null ? '' : v).slice(0, max || 300);
    const card = {
      key: s(key || raw.key, 200), jid: s(raw.jid, 80),
      phone: s(raw.phone, 30).replace(/[^\d]/g, ''), isGroup: !!raw.isGroup, weak: !!raw.weak,
      name: s(raw.name, 120), country: s(raw.country, 80), city: s(raw.city, 80),
      lang: DFY_OUT_LANGS.some(([c]) => c === raw.lang) ? raw.lang : '',
      type: DFY_CUST_TYPES.includes(raw.type) ? raw.type : '未确认',
      qty: s(raw.qty, 60), size: s(raw.size, 80), model: s(raw.model, 120),
      budget: s(raw.budget, 120),
      stage: DFY_CUST_STAGES.includes(raw.stage) ? raw.stage : '新询盘',
      nextStep: s(raw.nextStep, 300), notes: s(raw.notes, 2000),
      lastContactAt: +raw.lastContactAt || 0, followAt: +raw.followAt || 0,
      timeline: Array.isArray(raw.timeline)
        ? raw.timeline.filter((t) => t && t.text)
          .map((t) => ({ at: +t.at || 0, text: s(t.text, 500) })).slice(0, 100)
        : [],
      createdAt: +raw.createdAt || 0, updatedAt: +raw.updatedAt || 0,
    };
    return card.key && card.name ? card : null;
  }
  function custDueState(card, now) {
    const t = +(card && card.followAt) || 0;
    if (!t) return '';
    const n = now || Date.now();
    if (t < n) return 'overdue';
    const end = new Date(n); end.setHours(23, 59, 59, 999);
    return t <= end.getTime() ? 'today' : '';
  }
  function custDueCards(now) {
    if (!dfyCustomers) return [];
    return Object.values(dfyCustomers)
      .filter((c) => custDueState(c, now))
      .sort((a, b) => (+a.followAt || 0) - (+b.followAt || 0));
  }
  function custFmtTime(ts) {
    const t = +ts || 0;
    if (!t) return '';
    const d = new Date(t), now = new Date();
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate() + 1);
    if (sameDay(d, now)) return '今天 ' + hm;
    if (sameDay(d, tomorrow)) return '明天 ' + hm;
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
  }
  function custToLocalInput(ts) {
    const t = +ts || 0;
    if (!t) return '';
    const d = new Date(t), p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
      + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function custFromLocalInput(v) {
    const t = Date.parse(v || '');
    return isFinite(t) ? t : 0;
  }
  function custQuickDate(days) {
    const d = new Date();
    d.setDate(d.getDate() + days); d.setHours(9, 0, 0, 0);
    return d.getTime();
  }
  function custPostponeAt(card, days) {
    const base = Math.max(Date.now(), +(card && card.followAt) || 0);
    const d = new Date(base);
    d.setDate(d.getDate() + days); d.setHours(9, 0, 0, 0);
    return d.getTime() > Date.now() ? d.getTime() : custQuickDate(days);
  }
  function custTimeline(card, text) {
    if (!Array.isArray(card.timeline)) card.timeline = [];
    card.timeline.unshift({ at: Date.now(), text: String(text).slice(0, 500) });
    card.timeline = card.timeline.slice(0, 100);
  }
  function paintCustBadge() {
    const badge = document.querySelector('#dfy-toolbar .dfy-cust-badge');
    if (!badge) return;
    const n = custDueCards().length;
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.classList.toggle('dfy-show', n > 0);
    const btn = document.querySelector('#dfy-toolbar .dfy-cust-btn');
    if (btn) btn.title = n > 0
      ? '客户卡与跟进提醒：有 ' + n + ' 个客户今天到期/已逾期，点开查看'
      : '客户卡与跟进提醒：记国家/数量/阶段/下次跟进';
  }
  function custMaybeDueToast() {
    const bar = document.getElementById('dfy-toolbar');
    if (!bar || bar.style.display === 'none') return;
    const due = custDueCards();
    if (!due.length) return;
    const sig = due.map((c) => c.key + '@' + c.followAt).join('|');
    try {
      if (sessionStorage.getItem('dfyCustDueSig') === sig) return;
      sessionStorage.setItem('dfyCustDueSig', sig);
    } catch (e) { /* ignore */ }
    showToast(bar, '有 ' + due.length + ' 个客户今天要跟进，点工具栏「客户」查看', 6000);
  }
  function setOutLang(code) {
    if (!DFY_OUT_LANGS.some(([c]) => c === code) || outLang === code) return false;
    outLang = code;
    try { localStorage.setItem('dfyOutLang', code); } catch (e) { /* ignore */ }
    if (dfyPaintLang) dfyPaintLang();
    return true;
  }
  // 扫描时顺带识别当前聊天：切换客户时按客户卡语言自动切发文语种并 toast 明示，
  // 工具栏标签同步变化，不会无感发错语种；徽标/到期提示也在此刷新（页面内检查，
  // 不轮询客户消息）。未保存草稿按 key 暂存，切换回来还在。
  async function custOnScan() {
    if (!dfyAlive() || dfyCustScanBusy) return;
    dfyCustScanBusy = true;
    try {
      const identity = custIdentityFromDom();
      const prevKey = dfyCustCurrent ? dfyCustCurrent.key : '';
      dfyCustCurrent = identity;
      await ensureCustomers();
      paintCustBadge();
      custMaybeDueToast();
      if (identity && identity.key !== prevKey) {
        const card = dfyCustomers[identity.key];
        if (card && card.lang && setOutLang(card.lang)) {
          const bar = document.getElementById('dfy-toolbar');
          if (bar) showToast(bar, '已按客户卡切到' + outLangName() + '发文（' + (card.name || identity.title) + '）');
        }
        const panel = document.getElementById('dfy-customers');
        if (panel && panel.classList.contains('dfy-show') && dfyCustView === 'current'
          && (!dfyCustEditingKey || dfyCustEditingKey === prevKey)) {
          dfyCustEditingKey = identity.key;
          renderCustomerPanel();
        }
      }
    } catch (e) { /* 页面结构变化时静默，下轮重试 */ }
    dfyCustScanBusy = false;
  }
  function positionCustomerPanel() {
    const panel = document.getElementById('dfy-customers');
    const bar = document.getElementById('dfy-toolbar');
    if (!panel || !bar || !panel.classList.contains('dfy-show')) return;
    dfyPositionPanelNearBar(panel, bar);
  }
  function custField(label, key, value, opts) {
    const o = opts || {};
    const lab = document.createElement('label');
    if (o.wide) lab.className = 'dfy-c-wide';
    const cap = document.createElement('span'); cap.textContent = label;
    let input;
    if (o.options) {
      input = document.createElement('select');
      for (const [val, text] of o.options) {
        const op = document.createElement('option');
        op.value = val; op.textContent = text;
        if (val === value) op.selected = true;
        input.appendChild(op);
      }
    } else if (o.area) {
      input = document.createElement('textarea');
      input.rows = o.rows || 2; input.value = value || '';
    } else {
      input = document.createElement('input');
      input.type = o.type || 'text'; input.value = value || '';
    }
    input.dataset.custKey = key;
    if (o.placeholder) input.placeholder = o.placeholder;
    lab.append(cap, input);
    return lab;
  }
  function custCollectForm(panel) {
    const out = {};
    panel.querySelectorAll('[data-cust-key]').forEach((el) => {
      out[el.dataset.custKey] = el.value;
    });
    out.lastContactAt = custFromLocalInput(out.lastContactAt);
    out.followAt = custFromLocalInput(out.followAt);
    return out;
  }
  async function custSaveCurrent(bar, extraTimeline) {
    const panel = document.getElementById('dfy-customers');
    if (!panel || !dfyCustEditingKey) return null;
    await ensureCustomers();
    const identity = (dfyCustCurrent && dfyCustCurrent.key === dfyCustEditingKey)
      ? dfyCustCurrent : null;
    const old = dfyCustomers[dfyCustEditingKey] || null;
    const base = old || custBlank(identity || { key: dfyCustEditingKey, title: '' });
    const form = custCollectForm(panel);
    const card = custSanitize({ ...base, ...form, key: dfyCustEditingKey }, dfyCustEditingKey);
    if (!card) { showToast(bar, '客户名不能为空'); return null; }
    card.timeline = old && Array.isArray(old.timeline) ? old.timeline.slice() : [];
    card.createdAt = (old && old.createdAt) || Date.now();
    card.updatedAt = Date.now();
    if (identity) {
      card.jid = identity.jid; card.phone = identity.phone;
      card.isGroup = identity.isGroup; card.weak = identity.weak;
    }
    if (!old) custTimeline(card, '新建客户卡');
    if (old && old.stage !== card.stage) custTimeline(card, '阶段：' + old.stage + ' → ' + card.stage);
    if (card.followAt && (!old || +old.followAt !== +card.followAt)) {
      custTimeline(card, '下次跟进：' + custFmtTime(card.followAt));
    }
    if (extraTimeline) custTimeline(card, extraTimeline);
    dfyCustomers[card.key] = card;
    delete dfyCustDrafts[card.key];
    saveCustomers();
    if (identity && card.lang && setOutLang(card.lang)) {
      showToast(bar, '客户卡已保存，发文语种已切到' + outLangName());
    } else {
      showToast(bar, '客户卡已保存');
    }
    return card;
  }
  function custOpenChat(bar, card) {
    const pane = document.querySelector('#pane-side') || document;
    const items = pane.querySelectorAll(
      '[data-testid="cell-frame-container"], [role="listitem"], [role="row"]');
    let hit = null;
    for (const item of items) {
      const titled = item.querySelector('span[title]');
      const t = titled ? (titled.getAttribute('title') || '').trim() : '';
      const text = (item.innerText || '');
      if ((card.name && t === card.name)
        || (card.phone && text.replace(/[^\d]/g, '').includes(card.phone))) { hit = item; break; }
    }
    if (!hit) {
      showToast(bar, '左侧列表没找到「' + card.name + '」，请手动搜索打开（列表没加载到这一条）', 5000);
      return;
    }
    hit.click();
    setTimeout(() => {
      const now = custIdentityFromDom();
      if (now && (now.key === card.key || now.title === card.name)) {
        showToast(bar, '已打开「' + card.name + '」的聊天');
        dfyCustEditingKey = card.key;
        dfyCustView = 'current';
        renderCustomerPanel();
      } else {
        showToast(bar, '没确认打开的是「' + card.name + '」，请核对当前聊天再发消息', 5000);
      }
    }, 700);
  }
  function custExport(bar) {
    const payload = {
      app: 'dfy-whatsapp-customers', version: 1, exportedAt: new Date().toISOString(),
      cards: dfyCustomers || {},
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '客户卡备份-' + piToday() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    showToast(bar, '客户卡已导出 JSON（只含客户卡数据）');
  }
  async function custImport(bar, file) {
    let data;
    try { data = JSON.parse(await file.text()); }
    catch (e) { showToast(bar, '导入失败：不是有效的 JSON 文件'); return; }
    const rawCards = data && data.cards && typeof data.cards === 'object' ? data.cards
      : (data && typeof data === 'object' && !Array.isArray(data) ? data : null);
    if (!rawCards) { showToast(bar, '导入失败：文件里没有客户卡数据'); return; }
    const incoming = {};
    for (const [key, raw] of Object.entries(rawCards)) {
      const card = custSanitize(raw, key);
      if (card) incoming[card.key] = card;
    }
    const n = Object.keys(incoming).length;
    if (!n) { showToast(bar, '导入失败：没有可识别的客户卡'); return; }
    await ensureCustomers();
    const clash = Object.keys(incoming).filter((k) => dfyCustomers[k]).length;
    if (!confirm('导入 ' + n + ' 张客户卡？与现有客户合并'
      + (clash ? '，其中 ' + clash + ' 张与现有同客户，将以导入的为准覆盖' : '') + '。')) return;
    Object.assign(dfyCustomers, incoming);
    saveCustomers();
    renderCustomerPanel();
    showToast(bar, '已导入 ' + n + ' 张客户卡');
  }
  function renderCustomerPanel() {
    const panel = document.getElementById('dfy-customers');
    const bar = document.getElementById('dfy-toolbar');
    if (!panel || !bar || !dfyCustomers) return;
    panel.querySelectorAll('.dfy-c-tab').forEach((t) => {
      t.classList.toggle('dfy-active', t.dataset.view === dfyCustView);
      if (t.dataset.view === 'due') {
        const n = custDueCards().length;
        t.textContent = '今天到期' + (n ? '（' + n + '）' : '');
      }
      if (t.dataset.view === 'list') {
        t.textContent = '全部客户（' + Object.keys(dfyCustomers).length + '）';
      }
    });
    const body = panel.querySelector('.dfy-c-body');
    body.textContent = '';
    const mkBtn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.className = cls || 'dfy-c-mini';
      b.onclick = fn;
      return b;
    };
    const sec = (t) => {
      const s = document.createElement('div'); s.className = 'dfy-c-sec'; s.textContent = t; return s;
    };
    if (dfyCustView === 'current') {
      const identity = dfyCustCurrent;
      if (!dfyCustEditingKey && identity) dfyCustEditingKey = identity.key;
      if (!dfyCustEditingKey) {
        const empty = document.createElement('div'); empty.className = 'dfy-c-empty';
        empty.textContent = '先在左侧打开一个客户聊天，再点「客户」建卡；或到「全部客户」里看已有的卡。';
        body.appendChild(empty);
        return;
      }
      const saved = dfyCustomers[dfyCustEditingKey] || null;
      const isCurrent = !!(identity && identity.key === dfyCustEditingKey);
      const base = saved || custBlank(isCurrent ? identity : { key: dfyCustEditingKey, title: '' });
      const draft = dfyCustDrafts[dfyCustEditingKey] || null;
      const v = { ...base, ...(draft || {}) };
      const banner = document.createElement('div'); banner.className = 'dfy-c-banner';
      const nameEl = document.createElement('b');
      nameEl.textContent = (saved ? saved.name : base.name) || '未命名客户';
      banner.appendChild(nameEl);
      const tags = [];
      if (base.isGroup) tags.push('群聊');
      if (base.phone) tags.push('+' + base.phone);
      if (!isCurrent) tags.push('正在编辑的不是当前聊天');
      if (tags.length) banner.appendChild(document.createTextNode('　' + tags.join(' · ')));
      if (!saved) banner.appendChild(document.createTextNode('　还没建卡，填好点保存'));
      if (base.weak) {
        const warn = document.createElement('div'); warn.className = 'dfy-c-warn';
        warn.textContent = '没识别到号码，这张卡按名字绑定：同名客户可能串卡，保存前请核对是本人。';
        banner.appendChild(warn);
      }
      body.appendChild(banner);
      const grid = document.createElement('div'); grid.className = 'dfy-c-grid';
      grid.append(
        custField('客户名/群名', 'name', v.name),
        custField('首选语言（打开此客户自动切）', 'lang', v.lang,
          { options: [['', '未设置'], ...DFY_OUT_LANGS] }),
        custField('国家', 'country', v.country, { placeholder: '如：乌兹别克斯坦' }),
        custField('城市', 'city', v.city, { placeholder: '如：塔什干' }),
        custField('客户类型', 'type', v.type,
          { options: DFY_CUST_TYPES.map((t) => [t, t]) }),
        custField('阶段', 'stage', v.stage,
          { options: DFY_CUST_STAGES.map((t) => [t, t]) }),
        custField('数量', 'qty', v.qty, { placeholder: '如：550 樘' }),
        custField('尺寸', 'size', v.size, { placeholder: '如：960×2050' }),
        custField('型号/款式', 'model', v.model, { placeholder: '如：MM 8011 木纹' }),
        custField('预算/已谈价格', 'budget', v.budget, { placeholder: '如：USD 85/樘' }),
        custField('下一步', 'nextStep', v.nextStep,
          { wide: true, placeholder: '如：等他确认数量后发 PI' }),
        custField('最近联系', 'lastContactAt', custToLocalInput(v.lastContactAt),
          { type: 'datetime-local' }),
        custField('下次跟进提醒', 'followAt', custToLocalInput(v.followAt),
          { type: 'datetime-local' }),
        custField('备注', 'notes', v.notes,
          { wide: true, area: true, rows: 2, placeholder: '重要信息记这里，不覆盖历史记录' }),
      );
      grid.addEventListener('input', () => {
        dfyCustDrafts[dfyCustEditingKey] = custCollectForm(panel);
      });
      grid.addEventListener('change', () => {
        dfyCustDrafts[dfyCustEditingKey] = custCollectForm(panel);
      });
      body.append(sec('客户资料'), grid);
      const quick = document.createElement('div'); quick.className = 'dfy-c-row';
      const quickLabel = document.createElement('span');
      quickLabel.textContent = '提醒快捷：'; quickLabel.style.color = 'var(--dfy-p-sub)';
      quickLabel.style.fontSize = '12px';
      const setFollow = (ts) => {
        const input = panel.querySelector('[data-cust-key="followAt"]');
        if (input) input.value = custToLocalInput(ts);
        dfyCustDrafts[dfyCustEditingKey] = custCollectForm(panel);
        showToast(bar, '提醒设为 ' + custFmtTime(ts) + '，点保存生效');
      };
      quick.append(quickLabel,
        mkBtn('明天', '', () => setFollow(custQuickDate(1))),
        mkBtn('3天后', '', () => setFollow(custQuickDate(3))),
        mkBtn('下周', '', () => setFollow(custQuickDate(7))),
        mkBtn('清除提醒', '', () => setFollow(0)),
      );
      body.appendChild(quick);
      const actions = document.createElement('div'); actions.className = 'dfy-c-actions';
      actions.append(mkBtn('保存客户卡', 'dfy-c-primary', async () => {
        if (await custSaveCurrent(bar)) renderCustomerPanel();
      }));
      actions.append(mkBtn('记为刚联系', '', async () => {
        const input = panel.querySelector('[data-cust-key="lastContactAt"]');
        if (input) input.value = custToLocalInput(Date.now());
        if (await custSaveCurrent(bar, '已联系')) renderCustomerPanel();
      }));
      if (saved && saved.followAt) {
        actions.append(
          mkBtn('完成跟进', '', async () => {
            const input = panel.querySelector('[data-cust-key="followAt"]');
            if (input) input.value = '';
            const last = panel.querySelector('[data-cust-key="lastContactAt"]');
            if (last) last.value = custToLocalInput(Date.now());
            if (await custSaveCurrent(bar, '完成跟进')) renderCustomerPanel();
          }),
          mkBtn('延后1天', '', async () => {
            const input = panel.querySelector('[data-cust-key="followAt"]');
            if (input) input.value = custToLocalInput(custPostponeAt(saved, 1));
            if (await custSaveCurrent(bar, '提醒延后1天')) renderCustomerPanel();
          }),
          mkBtn('延后3天', '', async () => {
            const input = panel.querySelector('[data-cust-key="followAt"]');
            if (input) input.value = custToLocalInput(custPostponeAt(saved, 3));
            if (await custSaveCurrent(bar, '提醒延后3天')) renderCustomerPanel();
          }),
        );
      }
      if (saved) {
        actions.append(mkBtn('删除客户卡', 'dfy-c-mini dfy-c-del', () => {
          if (!confirm('删除「' + saved.name + '」的客户卡和全部记录？删了不能恢复。')) return;
          delete dfyCustomers[saved.key];
          delete dfyCustDrafts[saved.key];
          saveCustomers();
          dfyCustEditingKey = identity ? identity.key : '';
          renderCustomerPanel();
          showToast(bar, '客户卡已删除');
        }));
      }
      if (!isCurrent && identity) {
        actions.append(mkBtn('回到当前客户', '', () => {
          dfyCustEditingKey = identity.key;
          renderCustomerPanel();
        }));
      }
      body.appendChild(actions);
      body.appendChild(sec('跟进记录（新的在上，不覆盖历史）'));
      const tlRow = document.createElement('div'); tlRow.className = 'dfy-c-row';
      const tlInput = document.createElement('input');
      tlInput.placeholder = '加一条记录，如：已发目录，他说下周确认数量';
      tlInput.style.flex = '1'; tlInput.style.minWidth = '180px';
      const tlAdd = mkBtn('添加记录', '', async () => {
        const text = tlInput.value.trim();
        if (!text) { showToast(bar, '先写记录内容'); return; }
        if (await custSaveCurrent(bar, text)) renderCustomerPanel();
      });
      tlInput.onkeydown = (ev) => { if (ev.key === 'Enter') tlAdd.click(); };
      tlRow.append(tlInput, tlAdd);
      body.appendChild(tlRow);
      const tl = document.createElement('ul'); tl.className = 'dfy-c-tl';
      const records = (saved && saved.timeline) || [];
      if (!records.length) {
        const li = document.createElement('li');
        li.textContent = '还没有记录。保存客户卡、改阶段、设提醒都会自动记一条。';
        tl.appendChild(li);
      }
      for (const rec of records.slice(0, 12)) {
        const li = document.createElement('li');
        const at = document.createElement('span'); at.className = 'dfy-c-tl-at';
        at.textContent = rec.at ? custFmtTime(rec.at) : '';
        li.append(at, document.createTextNode(rec.text));
        tl.appendChild(li);
      }
      body.appendChild(tl);
      const hint = document.createElement('div'); hint.className = 'dfy-c-hint';
      hint.textContent = '数据只存在这台电脑的浏览器里，不上传；提醒只在 WhatsApp 网页打开时显示，网页关着不提醒；不会自动给客户发消息。';
      body.appendChild(hint);
      return;
    }
    // 全部客户 / 今天到期
    const search = document.createElement('input');
    search.className = 'dfy-c-search';
    search.placeholder = '搜索客户名/国家/城市/型号/备注…';
    search.value = dfyCustSearch;
    search.oninput = () => { dfyCustSearch = search.value; renderCustomerPanel(); };
    body.appendChild(search);
    if (dfyCustView === 'list') {
      const chips = document.createElement('div'); chips.className = 'dfy-c-row';
      for (const [val, label] of [['all', '全部'], ['today', '今天到期'], ['overdue', '已逾期']]) {
        const chip = mkBtn(label, 'dfy-c-chip' + (dfyCustFilter === val ? ' dfy-active' : ''), () => {
          dfyCustFilter = val; renderCustomerPanel();
        });
        chips.appendChild(chip);
      }
      body.appendChild(chips);
    }
    const q = dfyCustSearch.trim().toLowerCase();
    let cards = Object.values(dfyCustomers);
    if (dfyCustView === 'due') cards = cards.filter((c) => custDueState(c));
    else if (dfyCustFilter === 'today') cards = cards.filter((c) => custDueState(c) === 'today');
    else if (dfyCustFilter === 'overdue') cards = cards.filter((c) => custDueState(c) === 'overdue');
    if (q) {
      cards = cards.filter((c) => [c.name, c.country, c.city, c.model, c.notes, c.stage, c.phone]
        .join(' ').toLowerCase().includes(q));
    }
    cards.sort((a, b) => {
      const fa = +a.followAt || Infinity, fb = +b.followAt || Infinity;
      if (fa !== fb) return fa - fb;
      return (+b.updatedAt || 0) - (+a.updatedAt || 0);
    });
    if (!cards.length) {
      const empty = document.createElement('div'); empty.className = 'dfy-c-empty';
      empty.textContent = dfyCustView === 'due'
        ? '今天没有到期/逾期的跟进。'
        : (q ? '没有匹配的客户卡。' : '还没有客户卡。打开一个客户聊天，点「当前客户」填好保存。');
      body.appendChild(empty);
      return;
    }
    for (const card of cards) {
      const state = custDueState(card);
      const item = document.createElement('div');
      item.className = 'dfy-c-item' + (state ? ' dfy-' + state : '');
      const main = document.createElement('div'); main.className = 'dfy-c-main';
      main.title = '点击编辑这张客户卡';
      const name = document.createElement('div'); name.className = 'dfy-c-name';
      name.textContent = card.name + (card.isGroup ? '（群聊）' : '');
      const meta = document.createElement('div'); meta.className = 'dfy-c-meta';
      const bits = [card.stage, card.type !== '未确认' ? card.type : '',
        [card.country, card.city].filter(Boolean).join(' '),
        card.qty, card.model, card.budget].filter(Boolean);
      meta.textContent = bits.join(' · ');
      if (card.followAt) {
        const due = document.createElement('div');
        due.className = state === 'overdue' ? 'dfy-c-due-over'
          : state === 'today' ? 'dfy-c-due-today' : 'dfy-c-meta';
        due.textContent = (state === 'overdue' ? '已逾期跟进：' : '下次跟进：')
          + custFmtTime(card.followAt) + (card.nextStep ? ' · ' + card.nextStep : '');
        meta.appendChild(due);
      } else if (card.nextStep) {
        const nx = document.createElement('div');
        nx.textContent = '下一步：' + card.nextStep;
        meta.appendChild(nx);
      }
      main.append(name, meta);
      main.onclick = () => {
        dfyCustEditingKey = card.key;
        dfyCustView = 'current';
        renderCustomerPanel();
      };
      const acts = document.createElement('div'); acts.className = 'dfy-c-acts';
      acts.append(mkBtn('打开聊天', '', () => custOpenChat(bar, card)));
      if (card.followAt) {
        acts.append(
          mkBtn('完成', '', () => {
            card.followAt = 0; card.lastContactAt = Date.now(); card.updatedAt = Date.now();
            custTimeline(card, '完成跟进');
            saveCustomers(); renderCustomerPanel();
            showToast(bar, '「' + card.name + '」跟进已完成');
          }),
          mkBtn('延后1天', '', () => {
            card.followAt = custPostponeAt(card, 1); card.updatedAt = Date.now();
            custTimeline(card, '提醒延后1天到 ' + custFmtTime(card.followAt));
            saveCustomers(); renderCustomerPanel();
          }),
        );
      }
      acts.append(mkBtn('删除', 'dfy-c-mini dfy-c-del', () => {
        if (!confirm('删除「' + card.name + '」的客户卡和全部记录？删了不能恢复。')) return;
        delete dfyCustomers[card.key];
        delete dfyCustDrafts[card.key];
        if (dfyCustEditingKey === card.key) dfyCustEditingKey = '';
        saveCustomers(); renderCustomerPanel();
        showToast(bar, '客户卡已删除');
      }));
      item.append(main, acts);
      body.appendChild(item);
    }
  }
  function ensureCustomerPanel(bar) {
    let panel = document.getElementById('dfy-customers');
    if (panel) return panel;
    ensureStyle();
    panel = document.createElement('div');
    panel.id = 'dfy-customers';
    const head = document.createElement('div'); head.className = 'dfy-c-head';
    const title = document.createElement('span'); title.className = 'dfy-c-title';
    title.textContent = '客户卡与跟进提醒';
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button'; exportBtn.textContent = '导出备份';
    exportBtn.title = '把全部客户卡导出为 JSON 文件';
    exportBtn.onclick = async () => { await ensureCustomers(); custExport(bar); };
    const importBtn = document.createElement('button');
    importBtn.type = 'button'; importBtn.textContent = '导入';
    importBtn.title = '从备份 JSON 导入客户卡（合并，覆盖前会先确认）';
    const fileInput = document.createElement('input');
    fileInput.type = 'file'; fileInput.accept = '.json,application/json';
    fileInput.style.display = 'none';
    importBtn.onclick = () => fileInput.click();
    fileInput.onchange = () => {
      if (fileInput.files && fileInput.files[0]) custImport(bar, fileInput.files[0]);
      fileInput.value = '';
    };
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'dfy-c-close'; close.textContent = '✕';
    close.title = '关闭客户面板（也可点面板外或按 Esc）';
    close.setAttribute('aria-label', '关闭客户面板');
    close.onclick = (ev) => { ev.stopPropagation(); toggleCustomerPanel(bar, false); };
    head.append(title, exportBtn, importBtn, close, fileInput);
    const tabs = document.createElement('div'); tabs.className = 'dfy-c-tabs';
    for (const [view, label] of [['current', '当前客户'], ['list', '全部客户'], ['due', '今天到期']]) {
      const tab = document.createElement('button');
      tab.type = 'button'; tab.className = 'dfy-c-tab'; tab.dataset.view = view;
      tab.textContent = label;
      tab.onclick = () => { dfyCustView = view; renderCustomerPanel(); };
      tabs.appendChild(tab);
    }
    const body = document.createElement('div'); body.className = 'dfy-c-body';
    panel.append(head, tabs, body);
    document.body.appendChild(panel);
    if (!panel.dataset.dfyCloseBound) {
      panel.dataset.dfyCloseBound = '1';
      const onCustDown = (ev) => {
        if (!dfyAlive() || !panel.classList.contains('dfy-show')) return;
        const t = ev.target;
        if (t && t.closest && (t.closest('#dfy-customers') || t.closest('.dfy-cust-btn'))) return;
        toggleCustomerPanel(bar, false);
      };
      document.addEventListener('pointerdown', onCustDown, true);
      const onCustKey = (ev) => {
        if (!dfyAlive() || ev.key !== 'Escape' || !panel.classList.contains('dfy-show')) return;
        ev.preventDefault(); ev.stopPropagation();
        toggleCustomerPanel(bar, false);
      };
      document.addEventListener('keydown', onCustKey, true);
      dfyOnDispose(() => {
        document.removeEventListener('pointerdown', onCustDown, true);
        document.removeEventListener('keydown', onCustKey, true);
      });
    }
    return panel;
  }
  async function toggleCustomerPanel(bar, force) {
    const panel = ensureCustomerPanel(bar);
    const show = force !== undefined ? force : !panel.classList.contains('dfy-show');
    panel.classList.toggle('dfy-show', show);
    const btn = bar.querySelector('.dfy-cust-btn');
    if (btn) btn.classList.toggle('dfy-open', show);
    if (show) {
      togglePhrasePanel(bar, false);
      togglePiPanel(bar, false);
      dfyCustCurrent = custIdentityFromDom() || dfyCustCurrent;
      await ensureCustomers();
      if (dfyCustView === 'current' && dfyCustCurrent
        && (!dfyCustEditingKey || !dfyCustomers[dfyCustEditingKey])) {
        dfyCustEditingKey = dfyCustCurrent.key;
      }
      renderCustomerPanel();
      positionCustomerPanel();
      refreshGlass();
    }
  }
  // 每分钟只刷新徽标/到期提示（页面内检查，不读客户消息、不联网）
  const dfyCustTimer = setInterval(() => {
    if (!dfyAlive()) { clearInterval(dfyCustTimer); return; }
    if (dfyCustomers) { paintCustBadge(); custMaybeDueToast(); }
  }, 60000);
  dfyOnDispose(() => clearInterval(dfyCustTimer));
  // 供本地自动化测试核对纯逻辑（不暴露客户数据）
  try {
    window.__dfyWaTranslateCustomers = {
      parseJid: custParseJid, countryOf: custCountryOf, dueState: custDueState,
      quickDate: custQuickDate, postponeAt: custPostponeAt, sanitize: custSanitize,
      identityFromDom: custIdentityFromDom,
    };
  } catch (e) { /* ignore */ }

  // ---------- v3.8 自动更新 ----------
  // 助手负责查 version.json/下载/备份/覆盖；这里只负责发现新版、显示按钮、触发和重载。
  // 没配更新网址或助手没开时静默，不打扰。
  // v4.9.0 降级循环修复：原地更新后 getManifest() 可能仍是旧版缓存，
  // 与代码内 DFY_VERSION 取较大者，绝不把 <=当前 的版本当新版显示。
  // v4.9.8 根修：已装版本持久化。原地更新后旧 content 可能还没被换掉、
  // getManifest() 也可能是旧缓存，只靠这两者会把刚装好的版本又当新版提示
  // （更新到 v4.9.7 后还显示「更新 v4.9.7」）。已装版本存 localStorage，
  // 每次绘制/检查前重读取最大者，<=已装绝不提示。
  const dfyVerCmp = (a, b) => {
    const pa = String(a || '').split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b || '').split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++)
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    return 0;
  };
  let DFY_OWN_VERSION = DFY_VERSION;
  const dfyRefreshOwnVersion = (installed) => {
    let mv = '', stored = '';
    try { mv = chrome.runtime.getManifest().version || ''; } catch (e) {}
    try { stored = localStorage.getItem('dfyInstalledVersion') || ''; } catch (e) {}
    for (const v of [mv, stored, installed || ''])
      if (v && dfyVerCmp(v, DFY_OWN_VERSION) > 0) DFY_OWN_VERSION = String(v);
    try { localStorage.setItem('dfyInstalledVersion', DFY_OWN_VERSION); } catch (e) {}
    if (dfyUpdateInfo && !verNewer(dfyUpdateInfo.latest, DFY_OWN_VERSION)) dfyUpdateInfo = null;
    return DFY_OWN_VERSION;
  };
  let dfyUpdateInfo = null; // {latest, notes}
  let dfyUpdating = false;
  const verNewer = (a, b) => {
    const pa = String(a || '').split('.').map((x) => parseInt(x, 10) || 0);
    const pb = String(b || '').split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
    }
    return false;
  };
  dfyRefreshOwnVersion();
  // 后台持久化的已装版本（dfy-reload 时写入）前端也要读，localStorage 被清也不丢
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get('dfyInstalledVersion', (got) => {
        if (got && got.dfyInstalledVersion) { dfyRefreshOwnVersion(String(got.dfyInstalledVersion)); paintUpdateBtn(); }
      });
    }
  } catch (e) {}
  function setUpdateBtnLabel(btn, text) {
    let label = btn.querySelector('.dfy-upd-label');
    if (!label) {
      btn.innerHTML = '<span class="dfy-upd-fillbar"></span><span class="dfy-upd-label"></span>';
      label = btn.querySelector('.dfy-upd-label');
    }
    label.textContent = text;
  }
  function setUpdateBtnProgress(btn, percent, text) {
    const pct = Math.max(0, Math.min(100, Math.round(percent || 0)));
    btn.style.setProperty('--dfy-upd-pct', pct + '%');
    btn.classList.add('dfy-updating');
    setUpdateBtnLabel(btn, text || ('更新中 ' + pct + '%'));
    return pct;
  }
  let dfyChecking = false;
  function paintUpdateBtn() {
    if (!dfyAlive()) return;
    dfyRefreshOwnVersion();
    const barEl = document.getElementById('dfy-toolbar');
    if (barEl && barEl.dataset.dfyV && barEl.dataset.dfyV !== DFY_VERSION) return; // 旧栏不画
    const btn = document.querySelector('#dfy-toolbar .dfy-update-btn');
    if (!btn || dfyUpdating) return;
    btn.classList.remove('dfy-updating');
    btn.style.setProperty('--dfy-upd-pct', '0%');
    btn.disabled = false;
    if (dfyChecking) {
      btn.classList.remove('dfy-has-new'); btn.classList.add('dfy-checking');
      btn.disabled = true;
      setUpdateBtnLabel(btn, '检查中…');
      btn.title = '正在多线路检查新版…';
    } else {
      btn.classList.remove('dfy-checking', 'dfy-has-new');
      setUpdateBtnLabel(btn, '检查更新');
      btn.title = '点一下检查新版，有新版直接更新（只点一遍）；自动检查一周一次';
    }
  }
  let dfyCheckPromise = null;
  function toastCheckResult(bar, r) {
    if (!bar || !r) return;
    const oldHelper = r.helperVer && verNewer(DFY_OWN_VERSION, r.helperVer)
      ? '；注意语音助手还是旧版 v' + r.helperVer + '，请双击 helper/' + DFY_STOP_SCRIPT + ' 再双击 ' + DFY_START_SCRIPT + ' 重启一次'
      : '';
    if (r.error) {
      showToast(bar, '查更新失败：' + r.error, 12000);
    } else if (r.hasNew) {
      showToast(bar, '发现新版 v' + r.latest + '（当前 v' + DFY_OWN_VERSION + '），正在直接更新，不用再点' + oldHelper, 9000);
    } else {
      showToast(bar, '已是最新版 v' + DFY_OWN_VERSION
        + (r.checkedAt ? '（' + String(r.checkedAt).slice(11, 19) + ' 检查）' : '') + oldHelper, 7000);
    }
  }
  async function doCheckForUpdate(manual) {
    dfyRefreshOwnVersion();
    // 先查助手健康+版本：助手没开/旧版立刻明说，不再点了没反应干等
    let helperVer = '';
    try {
      const h = await helperRequest('health');
      helperVer = String((h && h.version) || '');
    } catch (e) {
      return { error: '语音助手没开或无响应（' + classifyHelperError(e) + '）', helperVer };
    }
    try {
      let r = await helperRequest('update-check', null, !!manual);
      // v5.2.2：响应缺 update 字段不再直接判助手太旧——慢线路超时竞态/响应异常
      // 也会这样。先自动重试一次：第二次不 force，走助手 60 秒结果缓存，秒回。
      if (!r || !r.update) {
        try { r = await helperRequest('update-check', null, false); } catch (e2) { /* 保留首次结果走下面分类 */ }
      }
      const u = (r && r.update) || {};
      // 助手磁盘 manifest/.installed-version 是已装真相：比前端记录新就采纳
      if (u.current) dfyRefreshOwnVersion(String(u.current));
      if (!r || !r.update) {
        // 只有助手版本真比扩展旧才报太旧；同版/更新还缺字段是响应异常，给可执行恢复路径
        if (helperVer && verNewer(DFY_OWN_VERSION, helperVer)) {
          return { error: '语音助手版本太旧（v' + helperVer + '），不支持新版查更新，请双击 helper/'
            + DFY_STOP_SCRIPT + ' 再双击 ' + DFY_START_SCRIPT + ' 重启助手，或手动覆盖新版包一次', helperVer };
        }
        return { error: '语音助手查更新响应异常（v' + (helperVer || '未知')
          + '），请双击 helper/' + DFY_STOP_SCRIPT + ' 再双击 ' + DFY_START_SCRIPT
          + ' 重启助手后，再点一次检查更新', helperVer };
      }
      // 清旧清单缓存：latest <= 当前一律丢弃（防降级循环），并清已提示标记
      dfyUpdateInfo = (u.configured && u.latest && verNewer(u.latest, DFY_OWN_VERSION))
        ? { latest: u.latest, notes: u.notes || '' } : null;
      try { Object.keys(sessionStorage).filter((k) => k.startsWith('dfyUpdateToasted-'))
        .forEach((k) => { if (!verNewer(k.slice(17), DFY_OWN_VERSION)) sessionStorage.removeItem(k); }); } catch (e) {}
      paintUpdateBtn();
      const hasNew = !!(dfyUpdateInfo && verNewer(dfyUpdateInfo.latest, DFY_OWN_VERSION));
      return { hasNew, latest: dfyUpdateInfo && dfyUpdateInfo.latest,
        checkedAt: u.checked_at || '', error: u.error ? String(u.error).slice(0, 240) : '',
        helperVer: String(r.version || helperVer || '') };
    } catch (e) {
      // v5.2.2：首次 force 检查慢线路超时，助手那边其实已算完并缓存60秒，
      // 自动再查一次（不 force）多半秒回，不让用户看到超时就放弃。
      try {
        const r2 = await helperRequest('update-check', null, false);
        if (r2 && r2.update) {
          const u2 = r2.update;
          if (u2.current) dfyRefreshOwnVersion(String(u2.current));
          dfyUpdateInfo = (u2.configured && u2.latest && verNewer(u2.latest, DFY_OWN_VERSION))
            ? { latest: u2.latest, notes: u2.notes || '' } : null;
          paintUpdateBtn();
          return { hasNew: !!dfyUpdateInfo, latest: dfyUpdateInfo && dfyUpdateInfo.latest,
            checkedAt: u2.checked_at || '', error: u2.error ? String(u2.error).slice(0, 240) : '',
            helperVer: String(r2.version || helperVer || '') };
        }
      } catch (e2) { /* 重试也失败，报首次错误 */ }
      return { error: classifyHelperError(e), helperVer };
    }
  }
  async function checkForUpdate(manual) {
    if (!dfyAlive()) return null;
    // v5.0.2：自动查一周最多一次，手动点随时可查
    try {
      const last = +localStorage.getItem('dfyLastUpdateCheck') || 0;
      if (!manual && Date.now() - last < 7 * 24 * 60 * 60 * 1000) return null;
      localStorage.setItem('dfyLastUpdateCheck', String(Date.now()));
    } catch (e) {}
    const bar = document.getElementById('dfy-toolbar');
    if (manual && bar) {
      showToast(bar, dfyCheckPromise ? '正在检查更新中，请稍等…' : '正在检查更新…', 12000);
    }
    dfyChecking = true; paintUpdateBtn();
    if (!dfyCheckPromise) {
      dfyCheckPromise = doCheckForUpdate(manual).finally(() => { dfyCheckPromise = null; });
    }
    let r;
    try { r = await dfyCheckPromise; }
    catch (e) { r = { error: classifyHelperError(e) }; }
    dfyChecking = false; paintUpdateBtn();
    if (manual) toastCheckResult(bar, r);
    else if (r && r.hasNew && bar) showToast(bar, '翻译助手有新版 v' + r.latest + '，点「检查更新」即可更新', 9000);
    return r;
  }
  // v4.5.1：不再弹单独进度卡，进度只显示在工具栏更新按钮里
  // （更新中 x% + 按钮内橙色填充条）；失败只弹 toast，旧版不动。
  async function applyUpdateFromToolbar(bar, btn) {
    if (dfyUpdating) return;
    dfyUpdating = true;
    // 点下去立刻在按钮里显示进度（不 confirm、不 await）
    btn.disabled = true;
    let lastPct = 0;
    const setPct = (percent, text) => {
      lastPct = Math.max(lastPct, Math.max(0, Math.min(100, Math.round(percent || 0))));
      return setUpdateBtnProgress(btn, lastPct, text);
    };
    setPct(1, '更新中 1%');
    const t0 = Date.now();
    let helperPct = 0, finished = false;
    // 本地兜底进度：旧助手没 /update/status、或线路慢，也每秒动起来（封顶 90%，完成才 100%）
    let iv = 0;
    const tick = () => {
      if (finished) return;
      const waited = Math.round((Date.now() - t0) / 1000);
      const local = Math.min(60, 3 + waited * 4); // 真实进度优先，本地兜底不再冲到90%假卡
      const pct = setPct(Math.max(helperPct, local));
      btn.title = '正在更新…已等 ' + waited + ' 秒（' + pct + '%）';
    };
    const ticker = setInterval(tick, 500);
    tick();
    const fail = (msg) => {
      btn.disabled = false;
      dfyUpdating = false;
      paintUpdateBtn();
      showToast(bar, '更新失败：' + msg + '。旧版没动，可以照常使用；也可以双击 helper/' + DFY_UPDATE_SCRIPT + ' 再试。', 10000);
    };
    try {
      const applyPromise = helperRequest('update-apply')
        .then((r) => ({ ok: true, r }), (e) => ({ ok: false, e }));
      let outcome = null;
      while (!outcome) {
        const raced = await Promise.race([
          applyPromise.then((v) => ({ done: true, v })),
          new Promise((res) => setTimeout(() => res({ done: false }), 450)),
        ]);
        if (raced.done) { outcome = raced.v; break; }
        try {
          const st = await helperRequest('update-status');
          const pr = (st && st.progress) || null;
          if (pr && pr.phase && pr.phase !== 'idle') {
            helperPct = Math.max(helperPct, pr.percent || 0);
            const detail = [pr.message || '', pr.total ? ('文件 ' + (pr.done || 0) + '/' + pr.total) : '']
              .filter(Boolean).join(' · ');
            if (detail) btn.title = detail;
          }
        } catch (e) { /* 旧助手无进度接口：本地兜底继续走 */ }
        tick();
      }
      finished = true; clearInterval(ticker);
      if (outcome.ok && outcome.r && outcome.r.updated) {
        const r = outcome.r;
        // v4.9.8：更新完成立刻清旧新版标记+重置每日计时，防按钮又变回
        // 「更新 v旧版」逼用户再点一遍/当天复查
        dfyUpdateInfo = null;
        dfyRefreshOwnVersion(String(r.to || ''));
        try { localStorage.setItem('dfyLastUpdateCheck', String(Date.now())); } catch (e) {}
        setPct(100, '更新完成');
        const note = r.helper_restarting
          ? '语音助手正在自动重启到新版，稍等几秒；工具栏会自动原地换成新版，不用刷新 WhatsApp'
          : r.helper_updated
          ? '语音助手也有更新：请双击 helper/' + DFY_STOP_SCRIPT + ' 再双击 ' + DFY_START_SCRIPT + ' 重启一次'
          : '扩展即将自动重载，工具栏原地换成新版，不用刷新 WhatsApp';
        btn.title = note;
        if (r.helper_updated) {
          for (let i = 0; i < 20; i++) {
            try {
              const h = await helperRequest('health');
              if (h && String(h.version) === String(r.to)) break;
            } catch (e) { /* 重启中 */ }
            await new Promise((res) => setTimeout(res, 1000));
          }
        }
        for (let n = 1; n >= 1; n--) {
          setPct(100, '更新完成');
          btn.title = '已更新到 v' + r.to + '，' + n + ' 秒后原地切换新版。' + note;
          await new Promise((res) => setTimeout(res, 1000));
        }
        try { sessionStorage.setItem('dfyJustUpdated', String(r.to)); } catch (e) { /* ignore */ }
        setPct(100, '切换新版中…');
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          try { await chrome.runtime.sendMessage({ type: 'dfy-reload', version: String(r.to) }); } catch (e) { /* 重载中 */ }
        } else location.reload();
        dfyUpdating = false;
        // 重注入若迟到，旧工具栏按钮恢复成「检查更新」，不停在更新完成/旧新版
        setTimeout(() => { if (btn.isConnected && !dfyUpdating) paintUpdateBtn(); }, 3000);
      } else if (outcome.ok) {
        dfyUpdateInfo = null;
        try { localStorage.setItem('dfyLastUpdateCheck', String(Date.now())); } catch (e) {}
        setPct(100, '更新完成');
        btn.disabled = false;
        dfyUpdating = false;
        paintUpdateBtn();
        showToast(bar, (outcome.r && outcome.r.message) || '已经是最新版', 7000);
      } else {
        fail(classifyHelperError(outcome.e));
      }
    } catch (e) {
      finished = true; clearInterval(ticker);
      fail(classifyHelperError(e));
    }
  }

  // 苹果玻璃放大镜：指针越靠近按钮中心，按钮鼓得越大（透镜感），邻居轻微跟随；
  // 镜面高光位置经 CSS 变量跟随指针。纯 transform，不引起布局跳动。

  // v4.9.0 沉浸光环境色提取：采样工具栏左右上方内容（气泡/图片/背景）的
  // 主色，光晕随内容变色漫溢——华为沉浸光感的核心，不是固定白光晕。
  function attachAmbient(bar) {
    const parse = (str) => {
      const m = (str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m || (m[4] !== undefined && +m[4] < 0.25)) return null;
      return [+m[1], +m[2], +m[3]];
    };
    const sat = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);
    const sample = (x, y) => {
      let best = null, bestScore = -1;
      for (const el of document.elementsFromPoint(x, y)) {
        if (bar.contains(el) || el === bar) continue;
        const col = parse(getComputedStyle(el).backgroundColor);
        if (!col) continue;
        const score = sat(col) + 18; // 优先有色内容（绿气泡等），无色背景兜底
        if (score > bestScore) { bestScore = score; best = col; }
        if (sat(col) > 46) break;
      }
      return best;
    };
    // v4.9.1：采样色多为深色背景（近黑），直接当光晕色等于没光（v4.9 病根）。
    // 转 HSL 后把明度抬到可见区、饱和补足；无色背景用 WhatsApp 绿/青蓝兜底色相。
    const boost = ([r, g, b], a, fallbackHue) => {
      r /= 255; g /= 255; b /= 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      let h = fallbackHue, satH = 0, l = (mx + mn) / 2;
      if (d > 0.02) {
        satH = d / (1 - Math.abs(2 * l - 1) || 1);
        if (mx === r) h = 60 * (((g - b) / d) % 6);
        else if (mx === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
        if (h < 0) h += 360;
      }
      if (satH < 0.14) { h = fallbackHue; satH = 0.62; }
      satH = Math.max(0.52, Math.min(0.85, satH));
      l = Math.max(0.52, Math.min(0.62, l));
      return 'hsla(' + Math.round(h) + ',' + Math.round(satH * 100) + '%,' +
        Math.round(l * 100) + '%,' + a + ')';
    };
    let iv = 0;
    const tick = () => {
      if (!bar.isConnected) { clearInterval(iv); return; }
      const r = bar.getBoundingClientRect();
      if (!r.width) return;
      const y = Math.max(8, r.top - 34);
      const L = sample(r.left + r.width * 0.22, y) || sample(r.left + 30, r.top - 90);
      const R = sample(r.left + r.width * 0.78, y) || sample(r.right - 30, r.top - 90);
      if (L) {
        bar.style.setProperty('--dfy-amb-l', boost(L, .55, 145));
        bar.style.setProperty('--dfy-amb-l-soft', boost(L, .20, 145));
      }
      if (R) {
        bar.style.setProperty('--dfy-amb-r', boost(R, .50, 205));
        bar.style.setProperty('--dfy-amb-r-soft', boost(R, .18, 205));
      }
    };
    tick();
    iv = setInterval(tick, 2600);
    bar.addEventListener('pointermove', (e) => { // 光随指动
      const r = bar.getBoundingClientRect();
      bar.style.setProperty('--dfy-lx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      bar.style.setProperty('--dfy-ly', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  }


  // v4.9.2 华为沉浸光感：光随指动 + 按压触点光晕。
  // 鼠标经过工具栏，柔光以惯性平滑跟随指针（lerp 插值，不跳变）；
  // 点击任意按钮，触点处光晕涟漪扩散。移开工具栏光慢慢熄灭。
  function attachPointerLight(bar) {
    const spot = document.createElement('div');
    spot.className = 'dfy-light-spot';
    spot.setAttribute('aria-hidden', 'true');
    bar.prepend(spot);
    const reduced = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0, inside = false, seeded = false;
    const step = () => {
      raf = 0;
      const k = reduced ? 1 : 0.20; // 惯性：光追着指针走，有拖尾柔感
      cx += (tx - cx) * k; cy += (ty - cy) * k;
      bar.style.setProperty('--dfy-px', cx.toFixed(1) + 'px');
      bar.style.setProperty('--dfy-py', cy.toFixed(1) + 'px');
      if (inside && (Math.abs(tx - cx) > 0.4 || Math.abs(ty - cy) > 0.4)) {
        raf = requestAnimationFrame(step);
      }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
    bar.addEventListener('pointermove', (e) => {
      const r = bar.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      if (!seeded) { cx = tx; cy = ty; seeded = true; }
      inside = true;
      bar.style.setProperty('--dfy-light-o', '1');
      kick();
    });
    bar.addEventListener('pointerleave', () => {
      inside = false; seeded = false;
      bar.style.setProperty('--dfy-light-o', '0');
    });
    // 点击触点光晕涟漪（捕获阶段，按钮自身逻辑不受影响）
    bar.addEventListener('pointerdown', (e) => {
      const btn = e.target && e.target.closest &&
        e.target.closest('button:not(.dfy-lang-opt)');
      if (!btn || !bar.contains(btn)) return;
      const r = btn.getBoundingClientRect();
      const d = Math.max(r.width, r.height) * 1.35;
      const rip = document.createElement('span');
      rip.className = 'dfy-ripple';
      rip.style.width = rip.style.height = d.toFixed(0) + 'px';
      rip.style.left = (e.clientX - r.left).toFixed(1) + 'px';
      rip.style.top = (e.clientY - r.top).toFixed(1) + 'px';
      btn.appendChild(rip);
      rip.addEventListener('animationend', () => rip.remove());
      setTimeout(() => rip.remove(), 900);
    }, true);
  }

  function attachLens(bar) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const clear = () => {
      bar.querySelectorAll('button:not(.dfy-lang-opt)').forEach((b) => {
        b.style.transform = '';
        b.style.removeProperty('--dfy-mx');
        b.style.removeProperty('--dfy-my');
      });
    };
    bar.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        bar.querySelectorAll('button:not(.dfy-lang-opt)').forEach((b) => {
          if (b.offsetParent === null && getComputedStyle(b).display === 'none') return;
          const r = b.getBoundingClientRect();
          if (!r.width) return;
          const dx = e.clientX - (r.left + r.width / 2);
          const dy = e.clientY - (r.top + r.height / 2);
          const fall = Math.exp(-((dx / 46) ** 2) - ((dy / 34) ** 2));
          const scale = 1 + 0.045 * fall;
          b.style.transform = 'translateY(' + (-1.2 * fall).toFixed(2) + 'px) scale(' + scale.toFixed(3) + ')';
          if (Math.abs(dx) <= r.width / 2 && Math.abs(dy) <= r.height / 2 + 6) {
            b.style.setProperty('--dfy-mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
            b.style.setProperty('--dfy-my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
          }
        });
      });
    });
    bar.addEventListener('pointerleave', clear);
  }


  // v4.8.1 实时折射（零彩虹）：单通道位移图（R/G 编码方向、整幅同一采样偏移，
  // 无 RGB 分通道=无色散），低强度 scale 2.0~2.8（最大偏移≈1.4px），再经磨砂
  // blur 柔化——边缘只有干净的背景弯折，不产生彩色边。仅工具栏，面板实色不用。
  let dfyGlassT = 0.55;
  const dfyGlassSizes = {};
  function dfyRefractionSupported() {
    try {
      return !!(window.CSS && CSS.supports &&
        (CSS.supports('backdrop-filter', 'url(#dfy-glass-bar) blur(2px)') ||
         CSS.supports('-webkit-backdrop-filter', 'url(#dfy-glass-bar) blur(2px)')));
    } catch (e) { return false; }
  }
  function ensureGlassSvg() {
    if (!dfyRefractionSupported()) return false;
    if (document.getElementById('dfy-glass-svg')) return true;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'dfy-glass-svg';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    svg.innerHTML = '<defs><filter id="dfy-glass-bar" x="0%" y="0%" width="100%" height="100%" ' +
      'color-interpolation-filters="sRGB">' +
      '<feImage data-dfy-map="dfy-glass-bar" x="0" y="0" width="100%" height="100%" ' +
      'preserveAspectRatio="none" result="dfyMap"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="dfyMap" data-dfy-disp="dfy-glass-bar" ' +
      'scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
    (document.body || document.documentElement).appendChild(svg);
    document.documentElement.classList.add('dfy-refract');
    return true;
  }
  function dfyGlassMapUrl(w, h, radius, band) {
    const f = Math.min(1, 760 / Math.max(w, h));
    const mw = Math.max(2, Math.round(w * f)), mh = Math.max(2, Math.round(h * f));
    const cv = document.createElement('canvas');
    cv.width = mw; cv.height = mh;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(mw, mh);
    const sdf = new Float32Array(mw * mh);
    for (let y = 0; y < mh; y++) {
      const py = (y + 0.5) / f;
      const qy = Math.abs(py - h / 2) - (h / 2 - radius);
      for (let x = 0; x < mw; x++) {
        const px = (x + 0.5) / f;
        const qx = Math.abs(px - w / 2) - (w / 2 - radius);
        const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
        sdf[y * mw + x] = Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - radius;
      }
    }
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const i = y * mw + x;
        const u = Math.max(0, Math.min(1, 1 - (-sdf[i]) / band));
        const prof = Math.pow(u * u * (3 - 2 * u), 1.3);
        const gx = sdf[y * mw + Math.min(mw - 1, x + 1)] - sdf[y * mw + Math.max(0, x - 1)];
        const gy = sdf[Math.min(mh - 1, y + 1) * mw + x] - sdf[Math.max(0, y - 1) * mw + x];
        const gl = Math.hypot(gx, gy) || 1;
        const o = i * 4;
        img.data[o] = Math.round(128 + (gx / gl) * prof * 127);
        img.data[o + 1] = Math.round(128 + (gy / gl) * prof * 127);
        img.data[o + 2] = 128;
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  }
  function dfyApplyGlassScale() {
    const n = document.querySelector('[data-dfy-disp="dfy-glass-bar"]');
    if (n) n.setAttribute('scale', (2.0 + 0.8 * dfyGlassT).toFixed(2)); // 低强度，杜绝彩边
  }
  let dfyGlassRaf = 0;
  function refreshGlass() {
    if (dfyGlassRaf) return;
    dfyGlassRaf = requestAnimationFrame(() => {
      dfyGlassRaf = 0;
      try {
        const el = document.getElementById('dfy-toolbar');
        if (!el || !ensureGlassSvg()) return;
        const r = el.getBoundingClientRect();
        const w = Math.round(r.width), h = Math.round(r.height);
        if (w < 8 || h < 8) return;
        const key = w + 'x' + h;
        if (dfyGlassSizes.bar !== key) {
          dfyGlassSizes.bar = key;
          const map = document.querySelector('[data-dfy-map="dfy-glass-bar"]');
          if (map) {
            const url = dfyGlassMapUrl(w, h, Math.min(999, h / 2, w / 2), 18);
            map.setAttribute('href', url);
            map.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
          }
        }
        dfyApplyGlassScale();
        if (!el.dataset.dfyGlassObs && window.ResizeObserver) {
          el.dataset.dfyGlassObs = '1';
          new ResizeObserver(() => refreshGlass()).observe(el);
        }
      } catch (e) { /* 折射失败回退纯磨砂，不影响功能 */ }
    });
  }

  // 玻璃通透感：v5.5.1 起去掉滑杆，固定最通透（原滑杆最大值 100）；
  // 旧的已存通透度忽略并迁移为 100。面板实底规矩不变，只改通透度。
  function applyGlassTransparency(v) {
    const t = Math.max(0, Math.min(100, Number(v) || 0)) / 100;
    dfyGlassT = t;
    const alpha = 0.22 - 0.18 * t;          // .22 -> .04（v4.9.9 终版清透；默认55%≈.12）
    const blur = (9 - 5 * t).toFixed(1);    // 9px -> 4px（默认≈6.3px，图案透出不糊）
    const sat = Math.round(150 + 28 * t);   // 145% -> 170%（背景颜色透出更鲜活）
    const bright = (1.07 + 0.06 * t).toFixed(3);
    const root = document.documentElement.style;
    root.setProperty('--dfy-alpha', alpha.toFixed(3));
    root.setProperty('--dfy-alpha-l', Math.max(0.15, Math.min(0.96, alpha + 0.03)).toFixed(3));
    root.setProperty('--dfy-blur', blur + 'px');
    root.setProperty('--dfy-sat', sat + '%');
    root.setProperty('--dfy-bright', bright);
    root.setProperty('--dfy-glass-t', t.toFixed(3));
    dfyApplyGlassScale();
  }
  function glassTransparency() {
    try { localStorage.setItem('dfyGlassTransparency', '100'); } catch (e) {}
    return 100;
  }

  function ensureToolbar() {
    const composer = getComposer();
    let bar = document.getElementById('dfy-toolbar');
    if (!composer) { if (bar) bar.style.display = 'none'; return; }
    if (bar && bar.dataset.dfyV !== DFY_VERSION) { bar.remove(); bar = null; } // 旧版残留栏拆掉重建
    if (bar) { positionToolbar(bar); return; }
    ensureStyle();
    bar = document.createElement('div');
    bar.id = 'dfy-toolbar';
    bar.dataset.dfyV = DFY_VERSION;
    bar.dataset.dfyTheme = themeOf(getFooter() || document.body);
    // 发文语种下拉（v4.5）：点开选常用语种，选择记住；中文→译文/话术都译成所选语种
    const langWrap = document.createElement('div');
    langWrap.className = 'dfy-lang-wrap';
    const btnLang = document.createElement('button');
    btnLang.type = 'button';
    btnLang.className = 'dfy-lang-btn';
    btnLang.title = '选择发出去的语种';
    btnLang.setAttribute('aria-haspopup', 'listbox');
    const langLabel = document.createElement('span');
    const langCaret = document.createElement('span');
    langCaret.className = 'dfy-lang-caret'; langCaret.textContent = '▾';
    btnLang.append(langLabel, langCaret);
    const langMenu = document.createElement('div');
    langMenu.className = 'dfy-lang-menu';
    langMenu.setAttribute('role', 'listbox');
    const paintLang = () => {
      langLabel.textContent = '发' + outLangName();
      langMenu.querySelectorAll('.dfy-lang-opt').forEach((o) =>
        o.classList.toggle('dfy-active', o.dataset.lang === outLang));
    };
    DFY_OUT_LANGS.forEach(([code, name]) => {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'dfy-lang-opt';
      opt.dataset.lang = code;
      opt.textContent = name;
      opt.setAttribute('role', 'option');
      opt.onclick = (ev) => {
        ev.stopPropagation();
        outLang = code;
        try { localStorage.setItem('dfyOutLang', code); } catch (e) { /* ignore */ }
        paintLang();
        langWrap.classList.remove('dfy-open');
        showToast(bar, '发文语种：' + name);
        refreshGlass();
      };
      langMenu.appendChild(opt);
    });
    btnLang.onclick = (ev) => {
      ev.stopPropagation();
      langWrap.classList.toggle('dfy-open');
      refreshGlass();
    };
    const closeLangMenu = (ev) => {
      if (!langWrap.isConnected) { document.removeEventListener('pointerdown', closeLangMenu, true); return; }
      if (ev.target && ev.target.closest && ev.target.closest('.dfy-lang-wrap')) return;
      langWrap.classList.remove('dfy-open');
    };
    document.addEventListener('pointerdown', closeLangMenu, true);
    const langEsc = (ev) => {
      if (ev.key === 'Escape') langWrap.classList.remove('dfy-open');
    };
    document.addEventListener('keydown', langEsc, true);
    dfyOnDispose(() => {
      document.removeEventListener('pointerdown', closeLangMenu, true);
      document.removeEventListener('keydown', langEsc, true);
    });
    langWrap.append(btnLang, langMenu);
    dfyPaintLang = paintLang;
    paintLang();
    const btnGo = document.createElement('button');
    btnGo.type = 'button';
    btnGo.className = 'dfy-go';
    btnGo.innerHTML = DFY_ICON_SWAP;
    const goLabel = document.createElement('span');
    goLabel.textContent = '中文→译文';
    btnGo.appendChild(goLabel);
    const btnMic = document.createElement('button');
    btnMic.type = 'button';
    btnMic.className = 'dfy-mic-btn';
    btnMic.title = '语音输入：点击开始说话、再点结束（或按住说话松开结束）。优先用已保存 Groq Key 的 Whisper 大模型转写中文填入，不自动发送；无 Key/失败回退浏览器识别（Chrome 语音服务）。识别后点「中文→译文」译外文';
    btnMic.setAttribute('aria-label', '语音输入');
    btnMic.setAttribute('aria-pressed', 'false');
    btnMic.innerHTML = DFY_ICON_MIC + '<span class="dfy-mic-dot"></span>';
    const micLabel = document.createElement('span');
    micLabel.textContent = '语音';
    btnMic.appendChild(micLabel);
    let micDownAt = 0, micHoldTimer = null;
    const micToggle = () => {
      if (dfyVoiceState) { dfyVoiceState.stop(); return; }
      const el = getComposer();
      if (!el) { showToast(bar, '先打开一个聊天'); return; }
      dfyStartGroqVoice(bar, btnMic, micLabel, composerText(el));
    };
    btnMic.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      micDownAt = Date.now();
      if (!dfyVoiceState) micToggle();
      else micHoldTimer = null; // 已在录：等 pointerup 判断是点击停还是误触
    });
    btnMic.addEventListener('pointerup', (ev) => {
      ev.preventDefault();
      const held = Date.now() - micDownAt;
      // 按住说话（>600ms）松开结束；快速点击是开关式：刚启动的这次点击不结束，
      // 录音中快速点击则结束（启动时刻距今>600ms 才算第二次点击）
      if (dfyVoiceState && held > 600 && Date.now() - dfyVoiceState.startedAt > 600) dfyVoiceState.stop();
      else if (dfyVoiceState && held <= 600 && Date.now() - dfyVoiceState.startedAt > 900) dfyVoiceState.stop();
    });
    btnMic.addEventListener('pointercancel', () => {
      if (dfyVoiceState && Date.now() - dfyVoiceState.startedAt > 600) dfyVoiceState.stop();
    });
    dfyOnDispose(() => { if (dfyVoiceState) { try { dfyVoiceState.stop(); } catch (e) {} dfyVoiceState = null; } });
    const btnPhrase = document.createElement('button');
    btnPhrase.type = 'button';
    btnPhrase.className = 'dfy-phrase-btn';
    btnPhrase.textContent = '话术';
    btnPhrase.title = '常用话术：点一条自动译成所选语种填入，可自己增删改';
    btnPhrase.onclick = () => togglePhrasePanel(bar);
    const btnPi = document.createElement('button');
    btnPi.type = 'button';
    btnPi.className = 'dfy-pi-btn';
    btnPi.textContent = 'PI';
    btnPi.title = '自动 PI：填买家/产品/价格，生成英俄双语 PI PDF，可带产品图';
    btnPi.onclick = () => togglePiPanel(bar);
    const btnCust = document.createElement('button');
    btnCust.type = 'button';
    btnCust.className = 'dfy-cust-btn';
    btnCust.title = '客户卡与跟进提醒：记国家/数量/阶段/下次跟进';
    const custLabel = document.createElement('span'); custLabel.textContent = '客户';
    const custBadge = document.createElement('span');
    custBadge.className = 'dfy-cust-badge'; custBadge.setAttribute('aria-label', '今天到期或已逾期的跟进数');
    btnCust.append(custLabel, custBadge);
    btnCust.onclick = () => toggleCustomerPanel(bar);
    const btnAuto = document.createElement('button');
    btnAuto.type = 'button';
    btnAuto.className = 'dfy-auto';
    btnAuto.title = '自动翻译外文消息（开/关）';
    btnAuto.innerHTML = '<span class="dfy-dot"></span><span>自动译</span>';
    const paintAuto = () => {
      btnAuto.classList.toggle('dfy-on', autoTranslate);
      btnAuto.setAttribute('aria-pressed', String(autoTranslate));
    };
    btnAuto.onclick = () => {
      autoTranslate = !autoTranslate;
      try { localStorage.setItem('dfyAutoTranslate', autoTranslate ? '1' : '0'); } catch (e) {}
      document.body.classList.toggle('dfy-auto-off', !autoTranslate);
      paintAuto();
      showToast(bar, autoTranslate ? '自动翻译已开' : '自动翻译已关（已有译文已隐藏）');
      if (autoTranslate) scan();
    };
    paintAuto();
    const btnMine = document.createElement('button');
    btnMine.type = 'button';
    btnMine.className = 'dfy-auto';
    btnMine.title = '自己发的外文消息也显示中文译文（开/关）';
    btnMine.innerHTML = '<span class="dfy-dot"></span><span>译我的</span>';
    const paintMine = () => {
      btnMine.classList.toggle('dfy-on', translateMine);
      btnMine.setAttribute('aria-pressed', String(translateMine));
    };
    btnMine.onclick = () => {
      translateMine = !translateMine;
      try { localStorage.setItem('dfyTranslateMine', translateMine ? '1' : '0'); } catch (e) {}
      document.body.classList.toggle('dfy-mine-off', !translateMine);
      paintMine();
      showToast(bar, translateMine ? '自己发的消息也翻译' : '自己发的消息不翻译');
      if (translateMine) scan();
    };
    paintMine();
    const btnUpdate = document.createElement('button');
    btnUpdate.type = 'button';
    btnUpdate.className = 'dfy-update-btn';
    btnUpdate.innerHTML = '<span class="dfy-upd-fillbar"></span><span class="dfy-upd-label">检查更新</span>';
    btnUpdate.title = '点一下检查新版，有新版直接更新（只点一遍）；自动检查一周一次';
    btnUpdate.onclick = async () => {
      // v4.9.8 只点一遍：已知有新版直接装；不知道就先查，查到新版
      // 在同一次点击里直接装，不再等按钮变成「更新 vX」点第二遍
      if (dfyUpdating || dfyChecking) return;
      if (dfyUpdateInfo && verNewer(dfyUpdateInfo.latest, DFY_OWN_VERSION)) {
        applyUpdateFromToolbar(bar, btnUpdate);
        return;
      }
      const r = await checkForUpdate(true);
      if (r && r.hasNew && !dfyUpdating) applyUpdateFromToolbar(bar, btnUpdate);
    };
    // 设置（v4.5.2）：通透滑杆收进齿轮按钮的玻璃弹出面板，工具栏更干净
    const settingsWrap = document.createElement('div');
    settingsWrap.className = 'dfy-settings-wrap';
    const btnSettings = document.createElement('button');
    btnSettings.type = 'button';
    btnSettings.className = 'dfy-settings-btn';
    btnSettings.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9c.24.6.86 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg>';
    btnSettings.title = '设置';
    btnSettings.setAttribute('aria-label', '设置');
    btnSettings.setAttribute('aria-haspopup', 'dialog');
    btnSettings.setAttribute('aria-expanded', 'false');
    const settingsPop = document.createElement('div');
    settingsPop.className = 'dfy-settings-pop';
    settingsPop.setAttribute('role', 'dialog');
    settingsPop.setAttribute('aria-label', '设置');
    const settingsHead = document.createElement('div');
    settingsHead.className = 'dfy-settings-head';
    const settingsTitle = document.createElement('span');
    settingsTitle.textContent = '设置';
    settingsHead.append(settingsTitle);
    // v5.5.0 大模型翻译双免费轮换：两个 Key 都只存本机 chrome.storage.local，
    // 不进分发包；没填走免费链路。输入框不回显已存的 Key，只显示状态。
    // Gemini 用手机上同一个 Google 账号在 AI Studio 领免费 Key（App 账号
    // 不等于 API 额度）；ChatGPT/Grok API 通常另付费，不接。
    let dfyLlmStatusCache = null;
    const llmSummary = document.createElement('div');
    llmSummary.className = 'dfy-groq-status';
    llmSummary.dataset.dfyLlmSummary = '1';
    const paintLlmStatuses = () => {
      const summaryNode = document.querySelector('[data-dfy-llm-summary]');
      if (summaryNode) {
        summaryNode.textContent = dfyKeySummaryText(dfyGroqEnabled, dfyGeminiEnabled);
      }
      document.querySelectorAll('[data-dfy-llm-status]').forEach((node) => {
        const provider = node.dataset.dfyLlmStatus;
        const enabled = provider === 'groq' ? dfyGroqEnabled : dfyGeminiEnabled;
        const st = dfyLlmStatusCache && dfyLlmStatusCache[provider];
        const ctlRoot = node.parentElement;
        const clearBtn = ctlRoot && ctlRoot.querySelector('[data-dfy-llm-clear]');
        const saveBtn = ctlRoot && ctlRoot.querySelector('[data-dfy-llm-save]');
        const keyInput = ctlRoot && ctlRoot.querySelector('[data-dfy-llm-input]');
        if (clearBtn) clearBtn.style.display = enabled ? '' : 'none';
        // v5.5.1：保存状态一眼看清——无新输入时按钮禁用，已存变「已保存 ✓」，
        // 输入框占位带尾号；粘贴了新 Key 才亮起「保存/保存新 Key」。
        const hasNew = !!(keyInput && keyInput.value.trim());
        if (saveBtn) {
          saveBtn.disabled = !hasNew;
          saveBtn.textContent = hasNew ? (enabled ? '保存新 Key' : '保存')
            : (enabled ? '已保存 ✓' : '保存');
        }
        if (keyInput) {
          keyInput.placeholder = enabled
            ? dfySavedKeyLabel(dfyKeyTails[provider]) + '，粘贴新 Key 可更换'
            : (keyInput.dataset.dfyPlaceholder || keyInput.placeholder);
        }
        const savedPrefix = enabled ? dfySavedKeyLabel(dfyKeyTails[provider]) + '。' : '未保存。';
        if (!enabled) {
          node.textContent = savedPrefix + (provider === 'gemini'
            ? '未开启。点上面链接，用手机上同一个 Google 账号登录 AI Studio → Create API key（免费版、不用绑卡）→ 复制粘贴到这里保存。免费版内容可能被 Google 用于改进产品；Key 只存这台电脑浏览器里，不要发聊天里。'
            : '未开启。点上面链接在 Groq 控制台复制/新建免费 Key，粘贴保存。Key 只存这台电脑浏览器里，不要发聊天里。');
        } else if (st && st.badKey) {
          node.textContent = savedPrefix + '⚠️ 这把 Key 好像无效（已被标记、不再重试），请检查后重新粘贴保存；期间自动用另一家/免费链路。';
        } else if (st && st.cooldownUntil > Date.now()) {
          const mins = Math.max(1, Math.ceil((st.cooldownUntil - Date.now()) / 60000));
          node.textContent = savedPrefix + '已开启，刚碰到限流/故障，冷却约 ' + mins +
            ' 分钟，期间自动用另一家/免费链路。Key 只存这台电脑浏览器里。';
        } else {
          node.textContent = savedPrefix + (provider === 'gemini'
            ? '已开启：Groq 限流/超时自动切 Gemini 免费版。免费版内容可能被 Google 用于改进产品；Key 只存这台电脑浏览器里，别把填了 Key 的浏览器配置分享给别人。'
            : '已开启：优先 Groq 大模型翻译，限流/超时自动切 Gemini（填了的话）或免费链路。Key 只存这台电脑浏览器里，别把填了 Key 的浏览器配置分享给别人。');
        }
      });
    };
    const refreshKeyTails = () => {
      try {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get(['dfyGroqKeyV1', 'dfyGeminiKeyV1'], (r) => {
            dfyKeyTails.groq = dfyKeyTailOf(r && r.dfyGroqKeyV1);
            dfyKeyTails.gemini = dfyKeyTailOf(r && r.dfyGeminiKeyV1);
            dfySetLlmEnabled('groq', !!dfyKeyTails.groq, false);
            dfySetLlmEnabled('gemini', !!dfyKeyTails.gemini, false);
            paintLlmStatuses();
          });
        }
      } catch (e) { /* 读不到就按当前状态显示 */ }
    };
    const refreshLlmStatus = async () => {
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          const r = await chrome.runtime.sendMessage({ type: 'dfy-llm-status' });
          if (r && r.ok) dfyLlmStatusCache = r;
        }
      } catch (e) { /* 状态拿不到就按已填/未填显示 */ }
      paintLlmStatuses();
    };
    const makeLlmKeyCtl = (provider, title, placeholder, linkText, linkUrl, storageField) => {
      const ctl = document.createElement('div');
      ctl.className = 'dfy-groq-ctl';
      const label = document.createElement('span');
      label.textContent = title;
      const row = document.createElement('div');
      row.className = 'dfy-groq-row';
      const input = document.createElement('input');
      input.type = 'password';
      input.className = 'dfy-groq-input';
      input.placeholder = placeholder;
      input.dataset.dfyPlaceholder = placeholder;
      input.dataset.dfyLlmInput = provider;
      input.addEventListener('input', () => paintLlmStatuses());
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', title + ' Key');
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'dfy-groq-btn';
      save.dataset.dfyLlmSave = provider;
      save.textContent = '保存';
      save.disabled = true;
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'dfy-groq-btn';
      clear.dataset.dfyLlmClear = provider;
      clear.textContent = '清除';
      row.append(input, save, clear);
      const status = document.createElement('div');
      status.className = 'dfy-groq-status';
      status.dataset.dfyLlmStatus = provider;
      const linkLine = document.createElement('div');
      linkLine.className = 'dfy-groq-status';
      const link = document.createElement('a');
      link.href = linkUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = linkText;
      linkLine.append(link);
      save.onclick = () => {
        const val = input.value.trim();
        if (!val) { showToast(bar, '先粘贴 Key 再保存'); return; }
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
          showToast(bar, '这个版本存不了 Key，请用 Chrome 扩展版');
          return;
        }
        chrome.storage.local.set({ [storageField]: val }, () => {
          if (chrome.runtime && chrome.runtime.lastError) {
            showToast(bar, '保存失败，请重试');
            return;
          }
          input.value = '';
          dfyKeyTails[provider] = dfyKeyTailOf(val);
          dfySetLlmEnabled(provider, true, true);
          dfyLlmStatusCache = null;
          paintLlmStatuses();
          refreshLlmStatus();
          showToast(bar, (provider === 'groq' ? 'Groq' : 'Gemini') + ' Key ' +
            dfySavedKeyLabel(dfyKeyTails[provider]) + '，正在按新链路重译');
        });
      };
      clear.onclick = () => {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) return;
        chrome.storage.local.remove(storageField, () => {
          input.value = '';
          dfyKeyTails[provider] = '';
          dfySetLlmEnabled(provider, false, false);
          dfyLlmStatusCache = null;
          paintLlmStatuses();
          showToast(bar, dfyLlmEnabled ? '已清除这一把 Key，另一家继续' : '已清除 Key，回到免费翻译');
        });
      };
      ctl.append(label, linkLine, row, status);
      return ctl;
    };
    const groqCtl = makeLlmKeyCtl(
      'groq', '大模型翻译 ① Groq（优先，免费）', '粘贴自己的 Groq Key',
      '打开 Groq 控制台领免费 Key ↗', 'https://console.groq.com/keys', 'dfyGroqKeyV1');
    const geminiCtl = makeLlmKeyCtl(
      'gemini', '大模型翻译 ② Gemini（轮换，免费）', '粘贴 Gemini API Key',
      '打开 AI Studio 领免费 Key ↗', 'https://aistudio.google.com/apikey', 'dfyGeminiKeyV1');
    const llmHint = document.createElement('div');
    llmHint.className = 'dfy-groq-status';
    llmHint.textContent = '两家都填自动轮换：Groq 先、限流切 Gemini、都失败走免费翻译。' +
      'ChatGPT/Grok 的 App 账号不能直接当 API 用（通常另付费），所以不接；Gemini 用同一个 Google 账号领免费 Key 就行。';
    const voiceHint = document.createElement('div');
    voiceHint.className = 'dfy-groq-status';
    voiceHint.textContent = '语音输入：工具栏「语音」按钮说中文填入输入框。已保存 Groq Key 时用 Whisper 大模型转写（音频发给 Groq、更准带标点）；没填/失败回退浏览器识别（音频走 Chrome 语音服务）。都不自动发送，识别后点「中文→译文」译外文。';
    // v5.6.8 个人纠正记忆：原文=固定译法，存本机，优先于内置术语
    const glossCtl = document.createElement('div');
    glossCtl.className = 'dfy-groq-ctl';
    const glossLabel = document.createElement('span');
    glossLabel.textContent = '我的纠正记忆（原文=固定译法）';
    const glossRow = document.createElement('div');
    glossRow.className = 'dfy-groq-row';
    const glossInput = document.createElement('input');
    glossInput.type = 'text';
    glossInput.className = 'dfy-groq-input';
    glossInput.placeholder = '如：тонаж=吨位';
    glossInput.setAttribute('aria-label', '纠正记忆条目');
    const glossAdd = document.createElement('button');
    glossAdd.type = 'button';
    glossAdd.className = 'dfy-groq-btn';
    glossAdd.textContent = '添加';
    glossRow.append(glossInput, glossAdd);
    const glossList = document.createElement('div');
    glossList.className = 'dfy-gloss-list';
    const glossHint = document.createElement('div');
    glossHint.className = 'dfy-groq-status';
    glossHint.textContent = '译错的说法加一条，以后固定这样译。只存这台电脑；没有条目不影响翻译。';
    const paintGlossary = () => {
      glossList.textContent = '';
      dfyUserGlossary.forEach((e, i) => {
        const item = document.createElement('div');
        item.className = 'dfy-gloss-item';
        const txt = document.createElement('span');
        txt.textContent = e.from + ' = ' + e.to;
        txt.title = txt.textContent;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'dfy-groq-btn';
        del.textContent = '删';
        del.onclick = () => {
          dfyUserGlossary.splice(i, 1);
          dfySaveUserGlossary(); paintGlossary();
          showToast(bar, '已删这条纠正记忆');
        };
        item.append(txt, del);
        glossList.appendChild(item);
      });
    };
    glossAdd.onclick = () => {
      const entry = dfyParseGlossaryInput(glossInput.value);
      if (!entry) { showToast(bar, '格式：原文=固定译法，如 тонаж=吨位'); return; }
      dfyUserGlossary = dfyUserGlossary.filter((e) => e.from !== entry.from);
      dfyUserGlossary.push(entry);
      dfyUserGlossary = dfyUserGlossary.slice(-100);
      dfySaveUserGlossary();
      glossInput.value = '';
      paintGlossary();
      showToast(bar, '已记住：' + entry.from + ' = ' + entry.to);
    };
    glossInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') glossAdd.onclick();
    });
    glossCtl.append(glossLabel, glossRow, glossList, glossHint);
    settingsPop.append(settingsHead, llmSummary, groqCtl, geminiCtl, llmHint, glossCtl, voiceHint);
    const setSettingsOpen = (open) => {
      settingsWrap.classList.toggle('dfy-open', open);
      btnSettings.setAttribute('aria-expanded', String(open));
      if (open) { refreshGlass(); paintLlmStatuses(); refreshKeyTails(); refreshLlmStatus(); paintGlossary(); }
    };
    btnSettings.onclick = (ev) => {
      ev.stopPropagation();
      const open = !settingsWrap.classList.contains('dfy-open');
      langWrap.classList.remove('dfy-open');
      setSettingsOpen(open);
    };
    const closeSettings = (ev) => {
      if (!settingsWrap.isConnected) { document.removeEventListener('pointerdown', closeSettings, true); return; }
      if (ev.target && ev.target.closest && ev.target.closest('.dfy-settings-wrap')) return;
      setSettingsOpen(false);
    };
    const settingsEsc = (ev) => {
      if (ev.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('pointerdown', closeSettings, true);
    document.addEventListener('keydown', settingsEsc, true);
    dfyOnDispose(() => {
      document.removeEventListener('pointerdown', closeSettings, true);
      document.removeEventListener('keydown', settingsEsc, true);
    });
    settingsWrap.append(btnSettings, settingsPop);
    const btnMin = document.createElement('button');
    btnMin.type = 'button';
    btnMin.className = 'dfy-min';
    btnMin.textContent = '–';
    btnMin.title = '收起成悬浮球（可拖动）';
    const setCollapsed = (collapsed) => {
      bar.classList.toggle('dfy-collapsed', collapsed);
      btnMin.textContent = collapsed ? '译' : '–';
      btnMin.title = collapsed ? '拖动移动，点按展开翻译栏' : '收起成悬浮球（可拖动）';
      if (collapsed) { langWrap.classList.remove('dfy-open'); setSettingsOpen(false); togglePhrasePanel(bar, false); togglePiPanel(bar, false); toggleCustomerPanel(bar, false); }
      positionToolbar(bar); // 展开回固定位，收起回球位
    };
    // 键盘 Enter/空格等无 pointer 的 click 走这里；鼠标短按由 attachBallDrag
    // 的 pointerup 直接展开并吞掉随后的 click，不会二次切换。
    btnMin.onclick = () => setCollapsed(!bar.classList.contains('dfy-collapsed'));
    btnGo.onclick = async () => {
      const el = getComposer(); if (!el) return;
      const text = (el.innerText || '').trim();
      if (!text) { showToast(bar, '先输入中文'); return; }
      if (!isChinese(text)) { showToast(bar, '输入框里不是中文，未翻译'); return; }
      if (outLang === 'zh-CN') { showToast(bar, '发文语种选的是中文，不用翻译'); return; }
      btnGo.disabled = true; goLabel.textContent = '翻译中…';
      try {
        const out = await translate(text, 'zh-CN', outLang);
        if (await setComposerText(el, out)) {
          showToast(bar, '已译成' + outLangName() + '，检查后点发送');
        } else {
          // 回读校验没通过：绝不谎报已译。尝试把原文写回，避免输入框留半截译文。
          if (composerText(el) !== normCmp(text)) await setComposerText(el, text);
          showToast(bar, '译文没写进输入框，原文保留，请重试');
        }
      } catch (e) {
        showToast(bar, '翻译失败，稍后再试，原文未动');
      }
      btnGo.disabled = false; goLabel.textContent = '中文→译文';
    };
    const dfyDivider = () => { const d = document.createElement('span'); d.className = 'dfy-divider'; d.setAttribute('aria-hidden', 'true'); return d; };
    bar.append(langWrap, btnGo, btnMic, dfyDivider(), btnPhrase, btnPi, btnCust, dfyDivider(), btnAuto, btnMine, dfyDivider(), btnUpdate, settingsWrap, btnMin);
    applyGlassTransparency(glassTransparency());
    attachLens(bar);
    /* v4.9.3 固定环境光已撤：不再采样环境色，只留光随指动+涟漪 */
    attachPointerLight(bar);
    attachBallDrag(bar, () => setCollapsed(false)); // v5.6.3 球可拖动，短按松手必展开
    document.body.appendChild(bar);
    positionToolbar(bar);
    dfyLoadBallPos(() => positionToolbar(bar)); // 读回上次拖到的位置
    paintUpdateBtn();
    ensureCustomers().then(() => paintCustBadge()).catch(() => {});
  }

  let timer = null;
  function scan() {
    if (!dfyAlive()) return;
    try {
      if (autoTranslate) collectRows().forEach(processRow);
      scanVoice();
      ensureToolbar();
      custOnScan();
    } catch (e) { /* 页面结构变化时不抛错，下轮重试 */ }
  }
  function schedule() { // 防抖400ms：合并 WA 的连续重渲染，只扫一次（v3.4 语音更快被发现）
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; scan(); }, 400);
  }
  const isOwnNode = (n) => n.nodeType === 1 &&
    (n.classList.contains('dfy-translation') || n.classList.contains('dfy-voice-wrap') ||
     n.id === 'dfy-toolbar' || n.id === 'dfy-toast' || n.id === 'dfy-phrases' || n.id === 'dfy-pi' || n.id === 'dfy-customers' || n.id === 'dfy-update-progress' || (n.closest && n.closest('.dfy-translation,.dfy-voice-wrap,#dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-customers')));
  const dfyObserver = new MutationObserver((mutations) => {
    // 只对 WA 自己的变化反应；我们插入译文/按钮/工具栏引起的变化一律忽略，断开跳动循环
    const relevant = mutations.some((m) => {
      if (m.target && m.target.closest && m.target.closest('.dfy-translation,.dfy-voice-wrap,#dfy-toolbar,#dfy-phrases,#dfy-pi,#dfy-customers')) return false;
      const nodes = [...m.addedNodes, ...m.removedNodes];
      return nodes.some((n) => !isOwnNode(n));
    });
    if (relevant) schedule();
  });
  dfyObserver.observe(document.body, { childList: true, subtree: true });
  dfyOnDispose(() => dfyObserver.disconnect());
  window.addEventListener('resize', schedule);
  dfyOnDispose(() => window.removeEventListener('resize', schedule));
  // 滚动只重定位工具栏，不全量扫描（滚动中反复扫是跳动来源之一）
  let scrollRaf = false;
  const dfyOnScroll = () => {
    if (scrollRaf) return; scrollRaf = true;
    requestAnimationFrame(() => {
      scrollRaf = false;
      const bar = document.getElementById('dfy-toolbar');
      if (bar) positionToolbar(bar);
    });
  };
  window.addEventListener('scroll', dfyOnScroll, true);
  dfyOnDispose(() => window.removeEventListener('scroll', dfyOnScroll, true));
  const dfyScanTimer = setInterval(scan, 8000); // 低频兜底；已译行同hash直接跳过，不碰DOM
  dfyOnDispose(() => clearInterval(dfyScanTimer));
  dfyOnDispose(() => { if (timer) clearTimeout(timer); });
  scan();
  // v5.0.2：自动查更新一周一次，手动点「检查更新」随时可查。
  const dfyWeeklyCheck = () => {
    let delay = 1500;
    try {
      const last = +localStorage.getItem('dfyLastUpdateCheck') || 0;
      delay = Math.max(1500, last + 7 * 24 * 60 * 60 * 1000 - Date.now());
    } catch (e) {}
    const t = setTimeout(() => { checkForUpdate(false); dfyWeeklyCheck(); },
      Math.min(delay, 2147483647));
    dfyOnDispose(() => clearTimeout(t));
  };
  dfyWeeklyCheck();
  // v5.0.2 孤儿守卫：旧版残留脚本若把按钮重绘成「更新 vX」或重建旧工具栏，
  // 立刻改回「检查更新」/拆掉重建，更新提示永不循环出现。
  const dfyGuardTimer = setInterval(() => {
    if (!dfyAlive()) { clearInterval(dfyGuardTimer); return; }
    const bar = document.getElementById('dfy-toolbar');
    if (!bar) return;
    if (bar.dataset.dfyV !== DFY_VERSION) { bar.remove(); ensureToolbar(); return; }
    if (!dfyUpdating && !dfyChecking) {
      const label = bar.querySelector('.dfy-update-btn .dfy-upd-label');
      if (label && /^更新 v/.test(label.textContent || '')) paintUpdateBtn();
    }
  }, 700);
  dfyOnDispose(() => clearInterval(dfyGuardTimer));
  // teardown：更新重注入新版前由新版调用，停掉本版一切后台活动并删 UI（译文块保留给新版接管）
  window.__dfyWaTranslateCleanup = () => {
    dfyDisposers.splice(0).reverse().forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
    ['dfy-toolbar','dfy-phrases','dfy-pi','dfy-customers','dfy-toast','dfy-update-progress','dfy-style','dfy-glass-svg']
      .forEach((id) => { const n = document.getElementById(id); if (n) n.remove(); });
    document.documentElement.classList.remove('dfy-refract');
    if (window.__dfyWaTranslateVersion === DFY_VERSION) delete window.__dfyWaTranslateVersion;
    delete window.__dfyWaTranslateV31;
    delete window.__dfyWaTranslateCleanup;
  };
  // 刚免刷新更新完：工具栏出现后报一句新版已生效
  try {
    const just = sessionStorage.getItem('dfyJustUpdated');
    if (just && just === DFY_VERSION) {
      sessionStorage.removeItem('dfyJustUpdated');
      try { localStorage.setItem('dfyLastUpdateCheck', String(Date.now())); } catch (e) {}
      setTimeout(() => {
        const bar = document.getElementById('dfy-toolbar');
        if (bar) showToast(bar, '已原地更新到 v' + DFY_VERSION + '，不用刷新 WhatsApp', 7000);
      }, 900);
    }
  } catch (e) { /* ignore */ }
})();
