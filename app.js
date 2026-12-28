/* ═══════════════════════════════════════════════════════════
   NOVA FX Risk Copilot — Application logic
   Vanilla JS · no external dependencies · bilingual (zh / en)
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ────────────────────────── Helpers ────────────────────────── */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fmt = (v, d = 4) => Number(v).toFixed(d);
const fmtPct = (v) => (v >= 0 ? '+' : '') + Number(v).toFixed(2) + '%';
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const cny = (n) => '¥' + Math.round(n).toLocaleString('en-US');
const num = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

/* ────────────────────────── i18n ────────────────────────── */
const I18N = {
  zh: {
    brandSub: 'Risk Copilot · 跨境资金风险智能助手',
    navDesk: '实时风险台', navBacktest: '策略回测',
    navGuidance: "使用指南", guideClose: '关闭使用指南', guideContinue: '进入工作台',
    guideTitle: "NOVA FX 使用指南",
    guideIntro: "从查看汇率和风险信号，到评估一笔回款的套保方案。",
    guideStart: "快速上手",
    guideChoose: "选择货币对",
    guideChooseText: "在实时风险台选择 USD/CNH、EUR/CNH、HKD/CNH 或 GBP/CNH。先看数据来源，再查看现价、日涨跌、MA5 和 30 日走势图。",
    guideAsk: "描述一笔真实敞口",
    guideAskText: "点右下角的 Copilot。输入币种、金额和预计到账日期，也可以补充行业、VAT 或现有套保安排。建议切换到英文版 Copilot 并用英文提问，回答通常更准确。",
    guideExample: "例：下个月有一笔 100 万美元回款，今天应该锁定多少？",
    guideCompare: "用回测比较策略",
    guideCompareText: "在策略回测中调整月度美元营收敞口，对比过去 180 天未套保基准和 NOVA 动态策略的累计人民币回款、波动率、95% VaR、最大回撤和夏普比率。",
    guideScore: "读懂风险分数",
    guideScoreText: "综合分数由市场、宏观、政策和知识四项加权。提交企业场景后，知识项可结合相关案例解释该场景的风险。",
    guideMarket: "市场",
    guideMacro: "宏观",
    guidePolicy: "政策",
    guideKnowledge: "知识",
    guideMapping: "默认套保映射",
    guideMappingText: "可在实时风险台的「风险映射」里调整阈值和比例。",
    guideAudit: "审核合同或发票",
    guideAuditText: "在实时风险台的审核区上传 TXT 或 CSV，核对提取的金额、结算期限和毛利率。PDF 可能显示模拟结果，使用前请核对来源。",
    guideData: "确认数据模式",
    guideDataText: "GitHub Pages 演示使用浏览器内置的本地引擎。连接 Python 后端后可使用原版数据与风险模型。若行情源不可用，后端也可能回退到模拟数据。使用结果前先看页面的数据来源标签。",

    modeLocal: '本地引擎', modeAi: 'AI 增强', modeBackend: 'Python 后端',
    btnSources: '数据源',
    sidePair: '货币对', sidePairHint: '4 组在岸 / 离岸',
    pairUsd: '美元 · 离岸人民币', pairEur: '欧元 · 离岸人民币', pairHkd: '港币 · 离岸人民币', pairGbp: '英镑 · 离岸人民币',
    sideSnapshot: '实时快照', snapSpot: '即期价', snapChange: '日涨跌', snapMa5: '5 日均线', snapRange: '30 日区间',
    sideSignal: '风险信号',
    sideVat: 'VAT 净回款台', fieldGross: '店铺日毛销售额（$）', fieldVat: '欧盟 VAT 税率',
    sideAsk: '试试这样问', sideAi: 'AI 引擎（可选）', apiKeyPh: '输入 API Key', aiHint: '留空则使用确定性本地引擎',
    sideIngest: '数据源拉取', ingestImf: 'IMF 宏观锚', ingestCfets: 'CFETS 中间价', ingestTreasury: '美债 10Y', ingestSnapshot: '实时快照',

    deskEyebrow: '实时监控 · 多因子引擎', deskTitle: '实时风险台',
    deskSub: '监测 {pair} 敞口，量化风险并生成可执行的套保建议',
    badgeUpdated: '更新于', btnRefresh: '刷新',
    dataSourceFallback: '模拟回退数据', dataSourceLive: '实时数据', dataSourceBackend: 'NOVA 真实后端 · Python',
    kpiSpot: '即期价', kpiChange: '日涨跌', kpiMa5: '5 日均线', kpiDeskMode: '工作台模式',
    kpiSpotSub: '{pair} 离岸价', kpiChangeSub: '较前一日收盘',
    kpiMa5Above: '即期高于 MA5', kpiMa5Below: '即期低于 MA5',
    maSignalBull: '偏多', maSignalBear: '偏空',
    modeMonitoring: '监测中', modeEnterprise: '企业评估',
    kpiDeskSubMonitoring: '提交敞口场景后升级', kpiDeskSubEnterprise: '已载入企业敞口场景',
    pillMonitoring: 'MONITOR', pillEnterprise: 'ACTIVE',

    secRiskEyebrow: '综合风险', secRiskTitle: '风险评分',
    ratingLow: '低风险', ratingMedium: '中度风险', ratingHigh: '高风险',
    signalAdviceLow: '风险可控 — 维持较低套保比例，保留敞口等待更优价位。',
    signalAdviceMedium: '风险中性 — 建议按 55% 常规节奏锁定远期。',
    signalAdviceHigh: '风险偏高 — 建议提高套保比例并尽快锁定远期汇率。',
    hedgeRec: '建议套保比例', hedgeSub: '按当前风险偏好映射', customMapping: '自定义映射生效',
    btnMapping: '风险偏好映射', btnWhy: '评分依据',
    dimMarket: '市场风险', dimMacro: '宏观风险', dimPolicy: '政策风险', dimKnowledge: '知识风险', dimContribution: '贡献',

    advTitle: 'NOVA 风险提示', advSub: 'VAT 净回款 RSI / MACD 技术叠加',
    advTextLow: '净回款动能偏弱，可保留更高比例敞口等待更优价位。',
    advTextMedium: '净回款动能处于中性区间，建议维持 55% 的常规远期套保节奏。',
    advTextHigh: '净回款动能过热，建议提高套保比例并锁定远期汇率。',

    chartEyebrow: '技术面 · 30 日', chartTitleSuffix: '30 日技术走势', chartSub: 'K 线 · MA5 · 成交量',
    btnOpenYahoo: 'Yahoo Finance', btnOpenChart: '放大图表', btnDownloadCsv: '导出 CSV',
    legendUp: '上涨', legendDown: '下跌', legendVol: '成交量',
    ttOpen: '开', ttHigh: '高', ttLow: '低', ttClose: '收', ttMa5: 'MA5', ttVol: '成交量', ttDay: '第 {n} 天',

    auditTitle: '合同与发票审计', auditSub: '上传发票或合同，自动提取敞口、账期与建议套保比例',
    btnSample: '下载示例发票', auditDropTitle: '拖拽文件到此处，或点击上传', auditDropSub: '支持 PDF · CSV · TXT',
    btnTrySample: '试用示例', auditEmpty: '尚未上传文件 — 可先试用示例',
    auditExposure: '敞口金额', auditTenor: '结算账期', auditMargin: '毛利率', auditRec: '建议远期套保',
    auditDone: '解析完成 · 已生成确定性审计结果', auditDays: '天',
    auditSimNote: '演示模式：结果基于文件名与货币对模拟', auditParsedNote: '已从文件文本中提取字段',
    auditCnh: 'CNH 风险敞口', auditAiReview: 'AI 合同审阅',

    copilotTitle: '口语化外汇助手', copilotSub: '结合实时行情、宏观锚与知识库的 RAG 问答',
    fabLabel: '打开外汇助手', fabCollapse: '收起外汇助手', resizeLabel: '拖拽调整聊天框大小', resizeTitle: '拖拽调整大小', btnClose: '关闭', chartSwipe: '左右滑动查看完整图表', tableSwipe: '左右滑动查看全部指标',
    btnClear: '清空对话', copilotInputPh: '询问 {pair} 的套保、VAT、支付或风险…', btnSend: '发送',
    disclaimer: '确定性评分与套保比例为权威口径，AI 仅提供解读，不改变数值。',
    factorSpot: '即期', factorMa5: 'MA5', factorMa30: 'MA30', factorBoll: '布林上轨', factorScore: '综合得分', factorHedge: '套保比例', factorPending: '待评估',

    chatWelcome1: '欢迎使用 NOVA 外汇风险助手 — 当前工作台：{pair}。',
    chatWelcome2: '已接入实时多因子行情（MA5 · 布林带 · MA30）。说出您的回款金额（如「100 万美元」），即可生成执行单。',
    replyTicketIntro: '{pair} 综合得分 {score}（{rating}），建议套保比例 {ratio}%。以下为确定性执行单：',
    replyTicketNote: '有效汇率 = 套保比例 × MA5 + (1 − 套保比例) × 即期；当前即期 {spot}，MA5 {ma5}。',
    replyGeneral: '{pair} 综合得分 {score}（{rating}），建议套保比例 {ratio}%。当前即期 {spot}，MA5 {ma5}。如需精确执行单，请直接说出回款金额，例如「下个月有 100 万美元回款」。',
    ticketTitle: '执行单', ticketExposure: '敞口金额', ticketHedgeRatio: '套保比例', ticketLock: '建议锁定', ticketOpen: '保留敞口', ticketCny: '隐含 CNH',
    playbooksLabel: '命中的知识库手册',
    intentGreeting: '问候',
    intentCapability: '能力说明',
    intentIrrelevant: '无关问题',
    intentAdjacentFinance: '邻近金融问题',
    intentKbInsufficient: '知识库信息不足',
    playbook1: '增值税与净回款管理', playbook2: '远期锁定执行手册', playbook3: '联系汇率压力与离岸流动性',
    chatThinking: '正在结合实时行情与知识库生成答复…',
    aiNarrativeLabel: 'AI 解读', knowledgeReasonLabel: '知识库推理',

    btEyebrow: '组合风险 · 量化评估', btTitle: '策略回测',
    btSub: '180 天动态叠加策略对比：无套保基准 vs NOVA 多因子动态套保',
    btRevenue: '月度美元收入敞口', btHorizon: '回测区间', btDaysUnit: '天', btHorizonSub: 'USDCNH=X · 日频数据',
    btDailyFlow: '日均美元敞口', btDailySub: '按月收入 / 30 折算',
    btNovaTotal: 'NOVA 累计 CNH', btNovaTotalSub: '较基准 {delta}', btSharpeUplift: '夏普提升', btSharpeSub: '相对无套保基准',
    btChartEyebrow: '累计回款 · 180 日', btChartTitle: '净值曲线对比', btChartSub: '180 天累计 CNH 回款 · 越高越好',
    btLegendBench: '无套保基准', btLegendNova: 'NOVA 动态叠加',
    btTableEyebrow: '指标对比', btTableTitle: '量化指标对比', thMetric: '指标', thBench: '无套保基准', thNova: 'NOVA 动态叠加', thDelta: '差异',
    mVol: '年化波动率', mVar: '95% 历史 VaR', mdd: '最大回撤', sharpe: '夏普比率', total: '累计 CNH 回款',
    btSpecTitle: '策略说明（学术参考）',
    spec1: '数据管线：fetch_real_market_data() → Alpha Vantage FX_DAILY（USDCNH=X），yfinance 备份 → 即期 + MA5；网络不可用时使用安全回退模拟。',
    spec2: '策略 A — 无套保基准：每日 CNH = 当日美元敞口 × 即期汇率（USD/CNH）。',
    spec3: '策略 B — NOVA 多因子动态叠加：综合得分 = 0.4×F₁（即期 ≥ MA5）+ 0.3×F₂（即期 ≥ 20 日布林上轨）+ 0.3×F₃（即期 ≥ MA30）。得分 ≥0.7 → 80% 套保；0.4–0.7 → 55%；<0.4 → 30%。有效汇率 = 套保比例 × MA5 + (1 − 套保比例) × 即期。',
    spec4: '指标：年化波动 = σ(日收益) × √365 · VaR₉₅ = 日 CNH 现金流 5% 分位 · 最大回撤 = 累计 CNH 净值峰谷回撤 · 夏普 = (μ − rf/365) / σ × √365（rf = 2%）。',

    modalSourcesTitle: '数据源与参考链接', modalSourcesSub: '所有外部数据均带缓存与来源标识',
    btnOpenLink: '打开链接',
    modalMappingTitle: '风险偏好映射', modalMappingSub: '调整分数阈值与套保比例，点击应用后更新建议',
    mapLowTh: '低风险上限（得分 ≤）', mapHighTh: '高风险阈值（得分 ≥）',
    mapLowRatio: '低风险套保比例', mapMedRatio: '中风险套保比例', mapHighRatio: '高风险套保比例',
    mapPreview: '当前映射预览', mapPreviewText: '综合得分 {score} → 预览套保比例 {ratio}%',
    btnReset: '恢复默认', btnApply: '应用映射',
    whyText: '综合得分 = 35% 市场 + 25% 宏观 + 25% 政策 + 15% 知识。市场分来自均线与布林带位置；宏观分来自 IMF 通胀与 GDP 差；政策分来自 CFETS 中间价与美债 10Y；知识分来自财政部手册库检索。确定性引擎给出最终分数，AI 仅做解读。',
    whyBackend: '后端评分说明',
    whyAi: 'AI 风险叙述',
    whyFinal: '综合得分',
    toastRefresh: '已刷新 {pair} 实时快照',
    toastIngest: '已拉取 {source} · 已缓存',
    toastApplied: '映射已应用', toastReset: '已恢复默认映射', toastDownload: '已开始下载',
    toastAudit: '审计完成 · {name}', toastNoFile: '未识别到有效文件',
  },
  en: {
    brandSub: 'Risk Copilot · Cross-Border Treasury Intelligence',
    navDesk: 'Live Risk Desk', navBacktest: 'Strategy Backtest',
    navGuidance: "Guidance", guideClose: 'Close guidance', guideContinue: 'Continue to workspace',
    guideTitle: "Using NOVA FX",
    guideIntro: "Read the market, assess an upcoming payout, and compare hedging outcomes.",
    guideStart: "Quick start",
    guideChoose: "Choose a currency pair",
    guideChooseText: "On the Live Risk Desk, select USD/CNH, EUR/CNH, HKD/CNH, or GBP/CNH. Check the data source, then review spot, daily change, MA5, and the 30-day chart.",
    guideAsk: "Describe an exposure",
    guideAskText: "Open Copilot from the lower-right button. Include the currency, amount, and expected settlement date. Add VAT, industry, or existing hedges if relevant.",
    guideExample: "Example: We expect a USD 1 million payout next month. How much should we lock today?",
    guideCompare: "Compare strategies in Backtest",
    guideCompareText: "Adjust monthly USD revenue in Strategy Backtest. Compare the unhedged benchmark and NOVA overlay over 180 days using cumulative CNH payout, volatility, 95% VaR, maximum drawdown, and Sharpe ratio.",
    guideScore: "Read the risk score",
    guideScoreText: "The composite score combines four weighted factors. A business scenario gives the knowledge layer context to surface relevant playbooks and explain the exposure.",
    guideMarket: "Market",
    guideMacro: "Macro",
    guidePolicy: "Policy",
    guideKnowledge: "Knowledge",
    guideMapping: "Default hedge mapping",
    guideMappingText: "Use Risk Mapping on the Live Risk Desk to adjust the thresholds and hedge ratios.",
    guideAudit: "Audit an invoice or contract",
    guideAuditText: "Upload a TXT or CSV in the audit section of the Live Risk Desk. Check the extracted amount, settlement term, and gross margin. PDF uploads may show simulated results. Verify the source before relying on them.",
    guideData: "Check the data mode",
    guideDataText: "The GitHub Pages demo runs the built-in browser engine. A connected Python backend provides the original NOVA models and data pipeline. The backend may fall back to simulated data if market feeds are unavailable. Check the source label before using the results.",

    modeLocal: 'Local Engine', modeAi: 'AI Enhanced', modeBackend: 'Python Backend',
    btnSources: 'Data Sources',
    sidePair: 'Currency Pair', sidePairHint: '4 DESK PAIRS',
    pairUsd: 'US Dollar · Offshore Yuan', pairEur: 'Euro · Offshore Yuan', pairHkd: 'HK Dollar · Offshore Yuan', pairGbp: 'British Pound · Offshore Yuan',
    sideSnapshot: 'Live Snapshot', snapSpot: 'Spot', snapChange: 'Day Change', snapMa5: 'MA5', snapRange: '30D Range',
    sideSignal: 'Risk Signal',
    sideVat: 'VAT Net Payout Desk', fieldGross: 'Daily Gross Revenue ($)', fieldVat: 'EU VAT Rate',
    sideAsk: 'Try Asking', sideAi: 'AI Engine (Optional)', apiKeyPh: 'Enter API key', aiHint: 'Leave blank to use the deterministic local engine',
    sideIngest: 'Data Ingestion', ingestImf: 'IMF Anchor', ingestCfets: 'CFETS Parity', ingestTreasury: 'US 10Y', ingestSnapshot: 'Live Snapshot',

    deskEyebrow: 'REAL-TIME MONITORING · MULTI-FACTOR ENGINE', deskTitle: 'Live Risk Desk',
    deskSub: 'Monitor {pair} exposure, quantify risk and generate actionable hedge recommendations',
    badgeUpdated: 'Updated', btnRefresh: 'Refresh',
    dataSourceFallback: 'Simulated fallback', dataSourceLive: 'Live feed', dataSourceBackend: 'NOVA real backend · Python',
    kpiSpot: 'Spot Price', kpiChange: 'Day Change', kpiMa5: 'MA5 Factor', kpiDeskMode: 'Desk Mode',
    kpiSpotSub: '{pair} offshore quote', kpiChangeSub: 'vs previous close',
    kpiMa5Above: 'Spot above MA5', kpiMa5Below: 'Spot below MA5',
    maSignalBull: 'Bullish', maSignalBear: 'Bearish',
    modeMonitoring: 'Monitoring', modeEnterprise: 'Enterprise',
    kpiDeskSubMonitoring: 'Submit an exposure scenario to upgrade', kpiDeskSubEnterprise: 'Enterprise scenario active',
    pillMonitoring: 'MONITOR', pillEnterprise: 'ACTIVE',

    secRiskEyebrow: 'COMPOSITE RISK', secRiskTitle: 'Risk Score',
    ratingLow: 'LOW RISK', ratingMedium: 'MEDIUM RISK', ratingHigh: 'HIGH RISK',
    signalAdviceLow: 'Risk contained — keep a lighter hedge and leave room for better levels.',
    signalAdviceMedium: 'Risk neutral — maintain the standard 55% forward hedging cadence.',
    signalAdviceHigh: 'Elevated risk — raise the hedge ratio and lock forwards soon.',
    hedgeRec: 'Hedge Recommendation', hedgeSub: 'Per current risk appetite mapping', customMapping: 'Custom mapping active',
    btnMapping: 'Risk Mapping', btnWhy: 'Why this score?',
    dimMarket: 'Market Risk', dimMacro: 'Macro Risk', dimPolicy: 'Policy Risk', dimKnowledge: 'Knowledge Risk', dimContribution: 'Contribution',

    advTitle: 'NOVA Risk Advisory', advSub: 'VAT net payout RSI / MACD overlay',
    advTextLow: 'Net payout momentum is soft — keep more exposure open for better levels.',
    advTextMedium: 'Net payout momentum is neutral — maintain the standard 55% forward hedging cadence.',
    advTextHigh: 'Net payout momentum is overheated — consider raising the hedge ratio and locking forwards.',

    chartEyebrow: 'TECHNICALS · 30 DAYS', chartTitleSuffix: '30-Day Technical Overview', chartSub: 'Candlestick · MA5 · Volume',
    btnOpenYahoo: 'Yahoo Finance', btnOpenChart: 'Expand Chart', btnDownloadCsv: 'Export CSV',
    legendUp: 'Up', legendDown: 'Down', legendVol: 'Volume',
    ttOpen: 'Open', ttHigh: 'High', ttLow: 'Low', ttClose: 'Close', ttMa5: 'MA5', ttVol: 'Volume', ttDay: 'Day {n}',

    auditTitle: 'Contract & Invoice Audit', auditSub: 'Upload an invoice or contract to extract exposure, tenor and recommended hedge ratio',
    btnSample: 'Download sample invoice', auditDropTitle: 'Drop a file here, or click to browse', auditDropSub: 'Supports PDF · CSV · TXT',
    btnTrySample: 'Try sample', auditEmpty: 'No file yet — try the sample',
    auditExposure: 'Exposure', auditTenor: 'Settlement Horizon', auditMargin: 'Gross Margin', auditRec: 'Rec. Forward Hedge',
    auditDone: 'Parsed · deterministic audit result ready', auditDays: 'days',
    auditSimNote: 'Demo mode: result simulated from filename and pair', auditParsedNote: 'Fields extracted from document text',
    auditCnh: 'CNH at risk', auditAiReview: 'AI contract review',

    copilotTitle: 'Colloquial FX Risk Copilot', copilotSub: 'RAG Q&A grounded in live desk, macro anchors and the playbook library',
    fabLabel: 'Open FX Copilot', fabCollapse: 'Collapse FX Copilot', resizeLabel: 'Drag to resize chat panel', resizeTitle: 'Drag to resize', btnClose: 'Close', chartSwipe: 'Swipe to view the full chart', tableSwipe: 'Swipe to see all metrics',
    btnClear: 'Clear chat', copilotInputPh: 'Ask about {pair} hedging, VAT, payouts…', btnSend: 'Send',
    disclaimer: 'Deterministic scores and hedge ratios are authoritative; AI only interprets and never alters them.',
    factorSpot: 'Spot', factorMa5: 'MA5', factorMa30: 'MA30', factorBoll: 'Bollinger ↑', factorScore: 'Final Score', factorHedge: 'Hedge Ratio', factorPending: 'Pending',

    chatWelcome1: 'Welcome to NOVA FX Risk Copilot — desk view: {pair}.',
    chatWelcome2: 'Wired to your live multi-factor desk (MA5 · Bollinger · MA30). State a payout size (e.g. “1 million USD”) to receive an execution ticket.',
    replyTicketIntro: '{pair} composite score {score} ({rating}) → recommended hedge ratio {ratio}%. Deterministic execution ticket below:',
    replyTicketNote: 'Effective rate = hedge ratio × MA5 + (1 − hedge ratio) × spot. Spot {spot} · MA5 {ma5}.',
    replyGeneral: '{pair} composite score {score} ({rating}) → recommended hedge ratio {ratio}%. Spot {spot} · MA5 {ma5}. For a precise execution ticket, state your payout size — e.g. “1 million USD payout next month”.',
    ticketTitle: 'EXECUTION TICKET', ticketExposure: 'Exposure', ticketHedgeRatio: 'Hedge Ratio', ticketLock: 'Forward Lock', ticketOpen: 'Keep Unhedged', ticketCny: 'Implied CNH',
    playbooksLabel: 'Retrieved playbooks',
    intentGreeting: 'Greeting',
    intentCapability: 'Capability',
    intentIrrelevant: 'Out of scope',
    intentAdjacentFinance: 'Nearby finance',
    intentKbInsufficient: 'Knowledge base insufficient',
    playbook1: 'VAT & Net Payout Management', playbook2: 'Forward Lock Execution Playbook', playbook3: 'Peg Stress & CNH Liquidity',
    chatThinking: 'Generating a reply from live desk data and the playbook library…',
    aiNarrativeLabel: 'AI interpretation', knowledgeReasonLabel: 'Knowledge reasoning',

    btEyebrow: 'PORTFOLIO RISK · QUANT EVALUATION', btTitle: 'Strategy Backtest',
    btSub: '180-day comparison: unhedged benchmark vs NOVA multi-factor dynamic overlay',
    btRevenue: 'Monthly USD Revenue Exposure', btHorizon: 'Backtest Horizon', btDaysUnit: 'Days', btHorizonSub: 'USDCNH=X · daily data',
    btDailyFlow: 'Daily USD Flow', btDailySub: 'Monthly revenue ÷ 30',
    btNovaTotal: 'NOVA Total CNH', btNovaTotalSub: 'vs benchmark {delta}', btSharpeUplift: 'Sharpe Uplift', btSharpeSub: 'vs unhedged benchmark',
    btChartEyebrow: 'CUMULATIVE PROCEEDS · 180 DAYS', btChartTitle: 'Equity Curve Comparison', btChartSub: '180-day cumulative CNH proceeds · higher is better',
    btLegendBench: 'Unhedged Benchmark', btLegendNova: 'NOVA Dynamic Overlay',
    btTableEyebrow: 'METRIC COMPARISON', btTableTitle: 'Quantitative Performance Comparison', thMetric: 'Metric', thBench: 'Unhedged Benchmark', thNova: 'NOVA Overlay', thDelta: 'Delta',
    mVol: 'Annualised Volatility', mVar: '95% Historical VaR', mdd: 'Max Drawdown', sharpe: 'Sharpe Ratio', total: 'Total CNH Proceeds',
    btSpecTitle: 'Strategy Specification (academic reference)',
    spec1: 'Data pipeline: fetch_real_market_data() → Alpha Vantage FX_DAILY (USDCNH=X), yfinance backup → spot + MA5; network-safe deterministic fallback when blocked.',
    spec2: 'Strategy A — Unhedged Spot Benchmark: daily CNH = (USD daily exposure) × spot (USD/CNH desk).',
    spec3: 'Strategy B — NOVA Multi-Factor Dynamic Overlay: integrated score = 0.4×F₁ (spot ≥ MA5) + 0.3×F₂ (spot ≥ 20d Bollinger upper) + 0.3×F₃ (spot ≥ MA30). Score ≥0.7 → 80% hedge; 0.4–0.7 → 55%; <0.4 → 30%. Effective rate = hedge × MA5 + (1 − hedge) × spot.',
    spec4: 'Metrics: Ann. Vol = σ(daily returns) × √365 · VaR₉₅ = 5th percentile daily CNH cash flow · MDD = peak-to-trough cumulative CNH equity · Sharpe = (μ − rf/365) / σ × √365 (rf = 2%).',

    modalSourcesTitle: 'Data Sources & References', modalSourcesSub: 'Every external source is cached and clearly labelled',
    btnOpenLink: 'Open link',
    modalMappingTitle: 'Risk Preference Mapping', modalMappingSub: 'Adjust score thresholds and hedge ratios; apply to update recommendations',
    mapLowTh: 'Low-risk ceiling (score ≤)', mapHighTh: 'High-risk threshold (score ≥)',
    mapLowRatio: 'Low-tier hedge ratio', mapMedRatio: 'Medium-tier hedge ratio', mapHighRatio: 'High-tier hedge ratio',
    mapPreview: 'Current mapping preview', mapPreviewText: 'Composite score {score} → preview hedge ratio {ratio}%',
    btnReset: 'Reset Defaults', btnApply: 'Apply Mapping',
    whyText: 'Composite = 35% Market + 25% Macro + 25% Policy + 15% Knowledge. Market uses MA / Bollinger positioning; Macro uses IMF inflation & GDP spreads; Policy uses CFETS parity and US 10Y yield; Knowledge uses treasury playbook retrieval. The deterministic engine sets the score; AI only interprets.',
    whyBackend: 'Backend score explanation',
    whyAi: 'AI risk narrative',
    whyFinal: 'Composite Score',
    toastRefresh: 'Refreshed {pair} live snapshot',
    toastIngest: 'Pulled {source} · cached',
    toastApplied: 'Mapping applied', toastReset: 'Defaults restored', toastDownload: 'Download started',
    toastAudit: 'Audit complete · {name}', toastNoFile: 'No valid file detected',
  },
};

/* ────────────────────────── Data ────────────────────────── */
const PAIRS = {
  'USD/CNH': {
    spot: 7.1832, change: -0.21, ma5: 7.1905, ma30: 7.1650, boll: 7.2310,
    rsi: 58.2, macd: 0.0031, seed: 7, vol: 0.0022, drift: 0.00015, dec: 4,
    scores: { market: 62.4, macro: 48.0, policy: 55.5, knowledge: 71.2 },
    baseCcy: 'USD', symbol: '$', volumeBase: 1200, vat: null,
  },
  'EUR/CNH': {
    spot: 7.8420, change: 0.34, ma5: 7.8215, ma30: 7.7990, boll: 7.8890,
    rsi: 64.1, macd: 0.0048, seed: 21, vol: 0.0028, drift: 0.0002, dec: 4,
    scores: { market: 71.0, macro: 52.5, policy: 49.0, knowledge: 64.0 },
    baseCcy: 'EUR', symbol: '€', volumeBase: 900, vat: 20,
  },
  'HKD/CNH': {
    spot: 0.9218, change: 0.05, ma5: 0.9206, ma30: 0.9175, boll: 0.9262,
    rsi: 46.8, macd: 0.0006, seed: 33, vol: 0.0008, drift: 0.00005, dec: 4,
    scores: { market: 28.0, macro: 30.0, policy: 38.0, knowledge: 52.0 },
    baseCcy: 'HKD', symbol: 'HK$', volumeBase: 1500, vat: null,
  },
  'GBP/CNH': {
    spot: 9.1240, change: -0.12, ma5: 9.1405, ma30: 9.0980, boll: 9.1760,
    rsi: 55.4, macd: 0.0022, seed: 47, vol: 0.0031, drift: -0.0001, dec: 4,
    scores: { market: 66.0, macro: 50.0, policy: 51.0, knowledge: 68.0 },
    baseCcy: 'GBP', symbol: '£', volumeBase: 700, vat: 20,
  },
};
const WEIGHTS = { market: 0.35, macro: 0.25, policy: 0.25, knowledge: 0.15 };
const RATING_COLOR = { low: '#34d399', medium: '#fbbf24', high: '#fb7185' };
const RATING_PILL = { low: 'pill-green', medium: 'pill-amber', high: 'pill-red' };
const DEFAULT_MAP = { lowTh: 33, highTh: 67, lowRatio: 30, medRatio: 55, highRatio: 80 };

const PAIR_PROMPTS = {
  'USD/CNH': {
    zh: ['下个月有一笔 100 万美元回款，今天应该锁定多少？', '我是美国站亚马逊卖家（零 VAT），这对现金流有什么影响？'],
    en: ['We have a 1 million USD payout next month — what should we lock today?', "I'm an Amazon US seller with zero VAT — how does this affect my cash flow?"],
  },
  'EUR/CNH': {
    zh: ['欧盟 VAT 挤压利润，按 19% 税率现在是套保的好时机吗？', '欧元近期波动剧烈，MACD 是否预示回款前会出现反转？'],
    en: ['EU VAT is eating into margins — with 19% VAT, is now a good time to hedge?', 'The euro has been moving fast — does MACD signal a reversal for my payout?'],
  },
  'HKD/CNH': {
    zh: ['香港是零 VAT 口岸，但 CNH 工资支出上升——今天有风险提示吗？', '现在把港币收入换成离岸人民币，还是等更好的宏观数据？'],
    en: ['Hong Kong is a zero-VAT port, but CNH payroll is rising — any risk alerts today?', 'Should we convert HKD revenue to CNH now or wait for better macro data?'],
  },
  'GBP/CNH': {
    zh: ['英国 VAT 扣掉 20% 利润——这如何影响净回款动能？', '英镑单边上涨，净回款 RSI 是否已超买，现在该套保吗？'],
    en: ['We lose 20% to UK VAT — how does that change our net payout momentum?', 'Sterling is rallying — is the net payout RSI overbought, or should we hedge now?'],
  },
};

const SOURCES = [
  { tag: 'IMF', name: { zh: 'IMF 世界经济展望', en: 'IMF World Economic Outlook' }, desc: { zh: '通胀与 GDP 预测 · 宏观锚', en: 'Inflation & GDP forecasts · macro anchor' }, url: 'https://www.imf.org/en/Publications/WEO' },
  { tag: 'CF', name: { zh: 'CFETS 人民币中间价', en: 'CFETS Central Parity' }, desc: { zh: '中国货币网官方中间价', en: 'Official parity from China Money' }, url: 'https://www.chinamoney.com.cn/english/bmkcpr/' },
  { tag: '10Y', name: { zh: '美国财政部收益率曲线', en: 'US Treasury Yield Curve' }, desc: { zh: '美债 10Y · 美联储观察代理', en: 'US 10Y yield · FedWatch proxy' }, url: 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve' },
  { tag: 'YF', name: { zh: 'Yahoo Finance · USDCNH=X', en: 'Yahoo Finance · USDCNH=X' }, desc: { zh: '离岸人民币即期与历史 K 线', en: 'Offshore yuan spot & historical candles' }, url: 'https://finance.yahoo.com/quote/USDCNH=X' },
  { tag: 'AV', name: { zh: 'Alpha Vantage · FX Daily', en: 'Alpha Vantage · FX Daily' }, desc: { zh: '备用日频汇率数据源', en: 'Fallback daily FX data feed' }, url: 'https://www.alphavantage.co/documentation/' },
  { tag: 'CN', name: { zh: '中国货币网', en: 'China Money' }, desc: { zh: '在岸 / 离岸人民币市场数据', en: 'Onshore / offshore CNY market data' }, url: 'https://www.chinamoney.com.cn/english/' },
];

/* ────────────────────────── State ────────────────────────── */
const params = new URLSearchParams(location.search);
const savedLang = (() => { try { return localStorage.getItem('nova-lang'); } catch (e) { return null; } })();
const navLang = (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
const initialLang = [params.get('lang'), savedLang].find((v) => v === 'zh' || v === 'en') || navLang;
const state = {
  lang: initialLang,
  pair: 'USD/CNH',
  provider: 'openai',
  apiKey: '',
  enterprise: false,
  llmEnhanced: false,
  updated: '12:42:08',
  mapping: { applied: { ...DEFAULT_MAP }, temp: { ...DEFAULT_MAP } },
  chats: {},
  audit: null,
  btRevenue: 100000,
};
// Normalise language value
if (!['zh', 'en'].includes(state.lang)) state.lang = 'zh';

function t(key, vars) {
  let s = (I18N[state.lang] && I18N[state.lang][key]) ?? I18N.en[key] ?? key;
  if (vars) for (const k of Object.keys(vars)) s = s.replaceAll('{' + k + '}', vars[k]);
  return s;
}

/* ────────────────────────── Backend bridge (Python API) ────────────────────────── */
const backend = { online: false, version: null, engine: null, ready: null };
let BT_DATA = null;

async function apiFetch(path, options = {}, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(path, { ...options, signal: ctrl.signal, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
const apiGet = (path, timeoutMs) => apiFetch(path, {}, timeoutMs);
const apiPost = (path, body, timeoutMs) => apiFetch(path, { method: 'POST', body: JSON.stringify(body || {}) }, timeoutMs);

function deskRequest() {
  return {
    pair: state.pair,
    mapping: state.mapping.applied,
    apiKey: state.apiKey,
    provider: state.provider,
    grossSales: Math.max(0, parseFloat(($('#grossInput') || {}).value) || 10000),
    vatRate: parseFloat(($('#vatSlider') || {}).value) || 20,
  };
}

function llmTimeout(baseMs, aiMs) {
  return state.apiKey ? aiMs : baseMs;
}

function applyBootstrap(data) {
  if (!data || !data.pairs) return;
  backend.online = true;
  backend.version = data.version || null;
  backend.engine = data.engine || 'nova-real-backend';
  if (data.weights) Object.assign(WEIGHTS, data.weights);
  if (data.defaultMap) {
    Object.assign(DEFAULT_MAP, data.defaultMap);
    state.mapping.applied = { ...DEFAULT_MAP };
    state.mapping.temp = { ...DEFAULT_MAP };
    syncMappingInputs();
  }
  Object.keys(data.pairs).forEach((key) => {
    if (!PAIRS[key]) return;
    const src = data.pairs[key];
    const dst = PAIRS[key];
    ['spot', 'change', 'ma5', 'ma30', 'boll', 'rsi', 'macd', 'dec', 'baseCcy', 'symbol', 'vat'].forEach((f) => {
      if (src[f] !== undefined) dst[f] = src[f];
    });
    if (src.scores) dst.scores = { ...src.scores };
    if (src.candles) SERIES[key] = { candles: src.candles, low30: src.low30, high30: src.high30 };
    if (src.riskScoreExplanation) dst.riskScoreExplanation = src.riskScoreExplanation;
    if (src.aiRiskNarrative) dst.aiRiskNarrative = src.aiRiskNarrative;
    if (src.hedgeRatio !== undefined) dst.hedgeRatio = src.hedgeRatio;
  });
  if (data.backtest) {
    BT_DATA = data.backtest;
    BT_SERIES = data.backtest.rows;
  }
}

function applyPairSnapshot(src) {
  if (!src || !src.pair || !PAIRS[src.pair]) return;
  const dst = PAIRS[src.pair];
  ['spot', 'change', 'ma5', 'ma30', 'boll', 'rsi', 'macd', 'dec', 'baseCcy', 'symbol', 'vat'].forEach((f) => {
    if (src[f] !== undefined) dst[f] = src[f];
  });
  if (src.scores) dst.scores = { ...src.scores };
  if (src.candles) SERIES[src.pair] = { candles: src.candles, low30: src.low30, high30: src.high30 };
  if (src.riskScoreExplanation) dst.riskScoreExplanation = src.riskScoreExplanation;
  dst.aiRiskNarrative = src.aiRiskNarrative || '';
  if (src.hedgeRatio !== undefined) dst.hedgeRatio = src.hedgeRatio;
  if (src.llmEnhanced) state.llmEnhanced = true;
}

async function refreshDeskFromBackend() {
  if (!backend.online) return null;
  try {
    const res = await apiPost('/api/refresh', deskRequest(), llmTimeout(30000, 120000));
    if (res && res.pair) applyPairSnapshot(res);
    if (res && res.updatedAt) {
      state.updated = res.updatedAt;
      const el = $('#updatedTime');
      if (el) el.textContent = res.updatedAt;
    }
    if (res && !res.llmEnhanced && !state.apiKey) state.llmEnhanced = false;
    renderSidebar();
    renderDesk();
    renderWhyFormula();
    return res;
  } catch (e) {
    return null;
  }
}

async function initBackend() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return; // file:// → local engine
  try {
    const data = await apiGet('/api/bootstrap', 60000);
    applyBootstrap(data);
  } catch (e) {
    backend.online = false;
  }
}

function ensureBackendReady() {
  if (!backend.ready) backend.ready = initBackend();
  return backend.ready;
}

/* ────────────────────────── Derived data ────────────────────────── */
function finalScore(pairKey) {
  const s = PAIRS[pairKey].scores;
  return WEIGHTS.market * s.market + WEIGHTS.macro * s.macro + WEIGHTS.policy * s.policy + WEIGHTS.knowledge * s.knowledge;
}
function ratingOf(score) { return score >= 67 ? 'high' : score > 33 ? 'medium' : 'low'; }
function hedgeFor(score, map) {
  if (score >= map.highTh) return map.highRatio;
  if (score <= map.lowTh) return map.lowRatio;
  return map.medRatio;
}
function activeHedge(pairKey) {
  return hedgeFor(finalScore(pairKey), state.mapping.applied);
}
function isCustomMapping() {
  const a = state.mapping.applied;
  return ['lowTh', 'highTh', 'lowRatio', 'medRatio', 'highRatio'].some((k) => a[k] !== DEFAULT_MAP[k]);
}

function lastBusinessDays(count) {
  const out = [];
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  while (out.length < count) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) out.unshift(new Date(d));
    d.setDate(d.getDate() - 1);
  }
  return out;
}
const fmtDate = (d) => {
  if (typeof d === 'string') return d;
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const SERIES = {};
function genSeries(pairKey) {
  if (SERIES[pairKey]) return SERIES[pairKey];
  const p = PAIRS[pairKey];
  const rnd = mulberry32(p.seed);
  const n = 30;
  const dates = lastBusinessDays(n);
  const closes = new Array(n);
  let cur = p.spot;
  for (let i = n - 1; i >= 0; i--) {
    closes[i] = cur;
    const step = (rnd() - 0.5) * 2 * p.vol + p.drift;
    cur = cur / (1 + step);
  }
  const candles = [];
  for (let i = 0; i < n; i++) {
    const close = closes[i];
    const prev = i === 0 ? close * (1 - (rnd() - 0.5) * p.vol) : closes[i - 1];
    const open = prev * (1 + (rnd() - 0.5) * p.vol * 0.55);
    const hi = Math.max(open, close) * (1 + rnd() * p.vol * 0.75);
    const lo = Math.min(open, close) * (1 - rnd() * p.vol * 0.75);
    const range = Math.abs(close - open) / close;
    const volume = Math.round(p.volumeBase * (0.55 + rnd() * 0.9) * (1 + range * 140));
    const ma5 = closes.slice(Math.max(0, i - 4), i + 1).reduce((a, b) => a + b, 0) / Math.min(5, i + 1);
    candles.push({
      date: dates[i], open: +open.toFixed(p.dec), high: +hi.toFixed(p.dec), low: +lo.toFixed(p.dec),
      close: +close.toFixed(p.dec), ma5: +ma5.toFixed(p.dec), volume,
    });
  }
  const lows = candles.map((c) => c.low);
  const highs = candles.map((c) => c.high);
  SERIES[pairKey] = { candles, low30: Math.min(...lows), high30: Math.max(...highs) };
  return SERIES[pairKey];
}

let BT_SERIES = [];
function genEquity(revenue) {
  const n = 180;
  const rnd = mulberry32(99);
  const daily = revenue / 30;
  const rate = 7.18;
  const rows = [];
  let bench = 0, nova = 0;
  for (let i = 0; i < n; i++) {
    const shock = (rnd() - 0.5) * 0.012;
    const drift = 0.00012;
    bench += daily * rate * (1 + drift + shock * 1.45);
    nova += daily * rate * (1 + drift + shock * 0.42 + 0.0005);
    rows.push({ i, bench, nova });
  }
  const benchTarget = 23.96 * revenue;
  const novaTarget = 24.528 * revenue;
  const bEnd = rows[n - 1].bench, nEnd = rows[n - 1].nova;
  rows.forEach((r) => { r.bench = (r.bench / bEnd) * benchTarget; r.nova = (r.nova / nEnd) * novaTarget; });
  return rows;
}

/* ────────────────────────── Charts (SVG) ────────────────────────── */
const PRICE_GEOM = {};

function priceChartSVG(pairKey, H = 380) {
  const p = PAIRS[pairKey];
  const s = genSeries(pairKey).candles;
  const W = 1000;
  const padL = 58, padR = 20, padT = 14, volH = 58, gap = 22, axisH = 24;
  const priceH = H - padT - volH - gap - axisH;
  const plotW = W - padL - padR;
  const n = s.length;
  const step = plotW / n;
  const x = (i) => padL + step * (i + 0.5);
  const maVals = s.map((d) => d.ma5);
  let min = Math.min(...s.map((d) => d.low), ...maVals);
  let max = Math.max(...s.map((d) => d.high), ...maVals);
  const pad = (max - min) * 0.09 || 0.01;
  min -= pad; max += pad;
  const y = (v) => padT + ((max - v) / (max - min)) * priceH;
  const yVolTop = H - axisH - volH;
  const vmax = Math.max(...s.map((d) => d.volume));
  const cw = Math.min(11, Math.max(4, step * 0.56));

  let out = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(pairKey)} price chart">`;
  out += `<defs>
    <linearGradient id="maGlow" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee" stop-opacity=".5"/><stop offset="1" stop-color="#818cf8" stop-opacity=".9"/></linearGradient>
  </defs>`;

  // horizontal grid + y labels
  for (let t = 0; t <= 4; t++) {
    const val = min + ((max - min) * t) / 4;
    const yy = y(val);
    out += `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="rgba(125,211,252,0.09)" stroke-width="1"/>`;
    out += `<text x="${padL - 10}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#6f8bb0" font-family="Inter, sans-serif">${fmt(val, p.dec)}</text>`;
  }
  // volume separator
  out += `<line x1="${padL}" y1="${yVolTop - gap / 2}" x2="${W - padR}" y2="${yVolTop - gap / 2}" stroke="rgba(125,211,252,0.08)" stroke-width="1"/>`;
  out += `<text x="${padL - 10}" y="${yVolTop - 2}" text-anchor="end" font-size="9" fill="#4f6a8c" font-family="Inter, sans-serif">VOL</text>`;

  // x labels (short MM-DD, evenly spaced, never overlapping)
  const labelStep = n > 40 ? 8 : 5;
  for (let i = 0; i < n; i += labelStep) {
    out += `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#5b7392" font-family="Inter, sans-serif">${fmtDate(s[i].date)}</text>`;
  }
  // last price guide + tag
  const sy = y(p.spot);
  out += `<line x1="${padL}" y1="${sy.toFixed(1)}" x2="${W - padR}" y2="${sy.toFixed(1)}" stroke="rgba(34,211,238,0.45)" stroke-width="1" stroke-dasharray="4 4"/>`;
  out += `<rect x="${W - padR - 54}" y="${(sy - 10).toFixed(1)}" width="52" height="20" rx="5" fill="#0e2238" stroke="rgba(34,211,238,0.55)" stroke-width="1"/>`;
  out += `<text x="${W - padR - 28}" y="${(sy + 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7fe3f5" font-family="Inter, sans-serif">${fmt(p.spot, p.dec)}</text>`;

  // volume bars
  s.forEach((d, i) => {
    const up = d.close >= d.open;
    const h = Math.max(1.5, (d.volume / vmax) * volH);
    const bx = x(i) - cw / 2;
    out += `<rect x="${bx.toFixed(1)}" y="${(H - axisH - h).toFixed(1)}" width="${cw.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${up ? 'rgba(52,211,153,0.32)' : 'rgba(251,113,133,0.32)'}"/>`;
  });

  // candles
  s.forEach((d, i) => {
    const up = d.close >= d.open;
    const color = up ? '#34d399' : '#fb7185';
    const cx = x(i);
    out += `<line x1="${cx.toFixed(1)}" y1="${y(d.high).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${y(d.low).toFixed(1)}" stroke="${color}" stroke-width="1.1" opacity="0.9"/>`;
    const top = y(Math.max(d.open, d.close));
    const bh = Math.max(1.4, Math.abs(y(d.open) - y(d.close)));
    out += `<rect x="${(cx - cw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${cw.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.2" fill="${color}" opacity="${up ? 0.92 : 0.9}"/>`;
  });

  // MA5 line
  const pts = s.map((d, i) => `${x(i).toFixed(1)},${y(d.ma5).toFixed(1)}`).join(' ');
  out += `<polyline points="${pts}" fill="none" stroke="url(#maGlow)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;

  // hover crosshair
  out += `<g id="pxCross" opacity="0" pointer-events="none">
    <line id="pxCrossLine" x1="0" y1="${padT}" x2="0" y2="${H - axisH}" stroke="rgba(125,211,252,0.45)" stroke-width="1" stroke-dasharray="3 3"/>
    <circle id="pxDot" cx="0" cy="0" r="4.5" fill="#22d3ee" stroke="#04111f" stroke-width="2"/>
  </g>`;
  // overlay capture
  out += `<rect id="pxHit" x="${padL}" y="${padT}" width="${plotW}" height="${H - padT - axisH}" fill="transparent"/>`;
  out += `</svg>`;

  PRICE_GEOM[H] = { W, H, padL, padR, padT, step, n, x, y, s };
  return out;
}

function attachPriceHover(svgHost, tooltipEl, pairKey, H) {
  const svg = svgHost.querySelector('svg');
  if (!svg) return;
  const g = PRICE_GEOM[H];
  const p = PAIRS[pairKey];
  const cross = svg.querySelector('#pxCross');
  const line = svg.querySelector('#pxCrossLine');
  const dot = svg.querySelector('#pxDot');
  const move = (e) => {
    const r = svg.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * g.W;
    const idx = clamp(Math.floor((vx - g.padL) / g.step), 0, g.n - 1);
    const d = g.s[idx];
    const cx = g.x(idx);
    line.setAttribute('x1', cx); line.setAttribute('x2', cx);
    dot.setAttribute('cx', cx); dot.setAttribute('cy', g.y(d.close));
    cross.setAttribute('opacity', '1');
    const up = d.close >= d.open;
    tooltipEl.innerHTML = `
      <div class="tt-title">${fmtDate(d.date)} · ${pairKey}</div>
      <div class="tt-row"><span>${t('ttOpen')}</span><b>${fmt(d.open, p.dec)}</b></div>
      <div class="tt-row"><span>${t('ttHigh')}</span><b>${fmt(d.high, p.dec)}</b></div>
      <div class="tt-row"><span>${t('ttLow')}</span><b>${fmt(d.low, p.dec)}</b></div>
      <div class="tt-row"><span>${t('ttClose')}</span><b class="${up ? 'up' : 'down'}">${fmt(d.close, p.dec)}</b></div>
      <div class="tt-row"><span>${t('ttMa5')}</span><b class="cy">${fmt(d.ma5, p.dec)}</b></div>
      <div class="tt-row"><span>${t('ttVol')}</span><b>${num(d.volume)}</b></div>`;
    tooltipEl.style.opacity = '1';
    if (idx < g.n / 2) { tooltipEl.style.left = 'auto'; tooltipEl.style.right = '10px'; }
    else { tooltipEl.style.left = '10px'; tooltipEl.style.right = 'auto'; }
  };
  svg.addEventListener('mousemove', move);
  svg.addEventListener('mouseleave', () => { cross.setAttribute('opacity', '0'); tooltipEl.style.opacity = '0'; });
}

const EQUITY_GEOM = {};
function equityChartSVG(H = 340) {
  const rows = BT_SERIES;
  const W = 1000;
  const padL = 74, padR = 24, padT = 18, padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = rows.length;
  const step = plotW / (n - 1);
  const x = (i) => padL + step * i;
  const all = rows.flatMap((r) => [r.bench, r.nova]);
  let min = Math.min(...all), max = Math.max(...all);
  const pad = (max - min) * 0.08 || 1;
  min -= pad; max += pad;
  const y = (v) => padT + ((max - v) / (max - min)) * plotH;
  const yk = (v) => (v >= 1e6 ? '¥' + (v / 1e6).toFixed(2) + 'M' : '¥' + Math.round(v / 1000) + 'k');

  let out = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Equity curve comparison">`;
  out += `<defs>
    <linearGradient id="novaStroke" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#818cf8"/></linearGradient>
    <linearGradient id="novaArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity=".28"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient>
  </defs>`;
  for (let k = 0; k <= 4; k++) {
    const val = min + ((max - min) * k) / 4;
    const yy = y(val);
    out += `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="rgba(125,211,252,0.09)" stroke-width="1"/>`;
    out += `<text x="${padL - 10}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#6f8bb0" font-family="Inter, sans-serif">${yk(val)}</text>`;
  }
  for (let i = 0; i < n; i += 30) {
    out += `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#5b7392" font-family="Inter, sans-serif">D${i + 1}</text>`;
  }
  const novaPts = rows.map((r) => `${x(r.i).toFixed(1)},${y(r.nova).toFixed(1)}`);
  const benchPts = rows.map((r) => `${x(r.i).toFixed(1)},${y(r.bench).toFixed(1)}`);
  out += `<path d="M ${novaPts.join(' L ')} L ${x(n - 1).toFixed(1)},${(H - padB).toFixed(1)} L ${x(0).toFixed(1)},${(H - padB).toFixed(1)} Z" fill="url(#novaArea)"/>`;
  out += `<polyline points="${benchPts.join(' ')}" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linejoin="round" stroke-dasharray="5 4"/>`;
  out += `<polyline points="${novaPts.join(' ')}" fill="none" stroke="url(#novaStroke)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  const last = rows[n - 1];
  out += `<circle cx="${x(n - 1).toFixed(1)}" cy="${y(last.nova).toFixed(1)}" r="4.5" fill="#22d3ee" stroke="#04111f" stroke-width="2"/>`;
  out += `<g id="eqCross" opacity="0" pointer-events="none">
    <line id="eqCrossLine" x1="0" y1="${padT}" x2="0" y2="${H - padB}" stroke="rgba(125,211,252,0.45)" stroke-width="1" stroke-dasharray="3 3"/>
    <circle id="eqDotN" cx="0" cy="0" r="4" fill="#22d3ee" stroke="#04111f" stroke-width="2"/>
    <circle id="eqDotB" cx="0" cy="0" r="4" fill="#94a3b8" stroke="#04111f" stroke-width="2"/>
  </g>`;
  out += `<rect id="eqHit" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent"/>`;
  out += `</svg>`;

  EQUITY_GEOM[H] = { W, H, padL, padR, padT, plotH, plotW, n, x, y, rows };
  return out;
}

function attachEquityHover(svgHost, tooltipEl, H) {
  const svg = svgHost.querySelector('svg');
  if (!svg) return;
  const g = EQUITY_GEOM[H];
  const cross = svg.querySelector('#eqCross');
  const line = svg.querySelector('#eqCrossLine');
  const dotN = svg.querySelector('#eqDotN');
  const dotB = svg.querySelector('#eqDotB');
  const move = (e) => {
    const r = svg.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * g.W;
    const idx = clamp(Math.round((vx - g.padL) / (g.plotW / (g.n - 1))), 0, g.n - 1);
    const d = g.rows[idx];
    const cx = g.x(idx);
    line.setAttribute('x1', cx); line.setAttribute('x2', cx);
    dotN.setAttribute('cx', cx); dotN.setAttribute('cy', g.y(d.nova));
    dotB.setAttribute('cx', cx); dotB.setAttribute('cy', g.y(d.bench));
    cross.setAttribute('opacity', '1');
    tooltipEl.innerHTML = `
      <div class="tt-title">${t('ttDay', { n: idx + 1 })} · USD/CNH</div>
      <div class="tt-row"><span>${t('btLegendBench')}</span><b>${cny(d.bench)}</b></div>
      <div class="tt-row"><span>${t('btLegendNova')}</span><b class="cy">${cny(d.nova)}</b></div>
      <div class="tt-row"><span>Δ</span><b class="up">+${cny(d.nova - d.bench)}</b></div>`;
    tooltipEl.style.opacity = '1';
    if (idx < g.n / 2) { tooltipEl.style.left = 'auto'; tooltipEl.style.right = '10px'; }
    else { tooltipEl.style.left = '10px'; tooltipEl.style.right = 'auto'; }
  };
  svg.addEventListener('mousemove', move);
  svg.addEventListener('mouseleave', () => { cross.setAttribute('opacity', '0'); tooltipEl.style.opacity = '0'; });
}

function gaugeSVG(score, color) {
  const W = 220, H = 146, cx = 110, cy = 118, r = 86;
  const len = Math.PI * r;
  const frac = clamp(score, 0, 100) / 100;
  const dash = len * frac;
  const theta = Math.PI * frac;
  const px = cx - r * Math.cos(theta);
  const py = cy - r * Math.sin(theta);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#34d399"/><stop offset="0.5" stop-color="#fbbf24"/><stop offset="1" stop-color="#fb7185"/>
      </linearGradient>
      <filter id="gaugeGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" stroke="rgba(125,211,252,0.12)" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" stroke="url(#gaugeGrad)" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${len.toFixed(1)}" filter="url(#gaugeGlow)"/>
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="6.5" fill="#ffffff" stroke="${color}" stroke-width="3"/>
    <text x="${cx}" y="${cy - 26}" text-anchor="middle" font-size="38" font-weight="800" fill="#f2fbff" font-family="Inter, 'PingFang SC', sans-serif">${score.toFixed(1)}</text>
    <text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="11" fill="#6f8bb0" font-family="Inter, sans-serif">/ 100</text>
    <text x="${cx - r}" y="${cy + 20}" text-anchor="middle" font-size="10" fill="#4f6a8c" font-family="Inter, sans-serif">0</text>
    <text x="${cx + r}" y="${cy + 20}" text-anchor="middle" font-size="10" fill="#4f6a8c" font-family="Inter, sans-serif">100</text>
  </svg>`;
}

function sparkSVG(values, color) {
  const w = 64, h = 22, pad = 2;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
    <polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" opacity="0.95"/>
  </svg>`;
}

function segBarHTML(score, map) {
  const lowW = clamp(map.lowTh, 0, 100);
  const highW = clamp(map.highTh - map.lowTh, 0, 100);
  const rest = Math.max(0, 100 - lowW - highW);
  return `<div class="seg-bar">
      <div class="seg-fill low" style="width:${lowW}%"></div>
      <div class="seg-fill med" style="width:${highW}%"></div>
      <div class="seg-fill high" style="width:${rest}%"></div>
      <div class="seg-marker" style="left:${clamp(score, 0, 100)}%"></div>
    </div>
    <div class="seg-labels"><span>0</span><span>${map.lowTh}</span><span>${map.highTh}</span><span>100</span></div>`;
}

/* ────────────────────────── Rendering ────────────────────────── */
function applyI18n() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.title = state.lang === 'zh' ? 'NOVA FX 风险助手' : 'NOVA FX Risk Copilot';
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  $$('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  $$('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  $$('.lang-switch button').forEach((b) => b.classList.toggle('active', b.dataset.lang === state.lang));
  if (typeof syncFabAria === 'function') syncFabAria();
}

function renderPromptChips() {
  const prompts = PAIR_PROMPTS[state.pair][state.lang];
  const chat = $('#chatPrompts');
  if (!chat) return;
  chat.classList.toggle('is-hidden', getChat(state.pair).length > 1);
  chat.innerHTML = prompts.map((p) => `<button type="button">${esc(p)}</button>`).join('');
  $$('button', chat).forEach((b) => b.addEventListener('click', () => {
    const input = $('#chatInput');
    input.value = b.textContent;
    chat.classList.add('is-hidden');
    input.focus();
  }));
}

function renderSidebar() {
  const p = PAIRS[state.pair];
  const s = genSeries(state.pair);
  const score = finalScore(state.pair);
  const rating = ratingOf(score);
  const color = RATING_COLOR[rating];

  $$('.pair-btn').forEach((b) => b.classList.toggle('active', b.dataset.pair === state.pair));

  $('#sideSpot').textContent = fmt(p.spot, p.dec);
  const chg = $('#sideChange');
  chg.textContent = fmtPct(p.change);
  chg.className = 'snap-value ' + (p.change >= 0 ? 'up' : 'down');
  $('#sideMa5').textContent = fmt(p.ma5, p.dec);
  $('#sideRange').textContent = `${fmt(s.low30, p.dec)}–${fmt(s.high30, p.dec)}`;

  const card = $('#signalCard');
  card.style.setProperty('--sig', color);
  $('#signalLevel').textContent = t('rating' + cap(rating));
  $('#signalScore').textContent = score.toFixed(1);
  $('#signalAdvice').textContent = t('signalAdvice' + cap(rating));

  $('#vatField').style.display = state.pair === 'EUR/CNH' ? '' : 'none';
  $('#vatValue').textContent = $('#vatSlider').value + '%';

  renderPromptChips();
}

function renderDesk() {
  const p = PAIRS[state.pair];
  const s = genSeries(state.pair);
  const score = finalScore(state.pair);
  const rating = ratingOf(score);
  const color = RATING_COLOR[rating];

  $('#deskSub').textContent = t('deskSub', { pair: state.pair });
  $('#dataSourceLabel').textContent = t(backend.online ? 'dataSourceBackend' : 'dataSourceFallback');
  $('#updatedTime').textContent = state.updated;
  const modeBadge = $('#modeBadge');
  const useAi = state.llmEnhanced;
  modeBadge.classList.toggle('ai', useAi || backend.online);
  modeBadge.querySelector('span').textContent = t(useAi ? 'modeAi' : backend.online ? 'modeBackend' : 'modeLocal');

  // KPI
  $('#kpiSpot').textContent = fmt(p.spot, p.dec);
  $('#kpiSpotSub').textContent = t('kpiSpotSub', { pair: state.pair });
  const kc = $('#kpiChange');
  kc.textContent = fmtPct(p.change);
  kc.className = 'kpi-value ' + (p.change >= 0 ? 'up' : 'down');
  $('#kpiChangeSub').textContent = t('kpiChangeSub');
  $('#kpiMa5').textContent = fmt(p.ma5, p.dec);
  const above = p.spot >= p.ma5;
  $('#kpiMa5Sub').textContent = t(above ? 'kpiMa5Above' : 'kpiMa5Below');
  const sig = $('#kpiMa5Signal');
  sig.textContent = t(above ? 'maSignalBull' : 'maSignalBear');
  sig.className = 'pill ' + (above ? 'pill-green' : 'pill-red');
  $('#kpiDeskMode').textContent = t(state.enterprise ? 'modeEnterprise' : 'modeMonitoring');
  $('#kpiDeskModeSub').textContent = t(state.enterprise ? 'kpiDeskSubEnterprise' : 'kpiDeskSubMonitoring');
  const mp = $('#kpiDeskModePill');
  mp.textContent = t(state.enterprise ? 'pillEnterprise' : 'pillMonitoring');
  mp.className = 'pill ' + (state.enterprise ? 'pill-green' : 'pill-amber');

  const closes = s.candles.map((d) => d.close);
  $('#sparkSpot').innerHTML = sparkSVG(closes.slice(-16), p.change >= 0 ? '#34d399' : '#fb7185');
  const rets = [];
  for (let i = closes.length - 16; i < closes.length; i++) rets.push(closes[i] - closes[i - 1]);
  $('#sparkChange').innerHTML = sparkSVG(rets, p.change >= 0 ? '#34d399' : '#fb7185');

  // Gauge + rating
  $('#gaugeWrap').innerHTML = gaugeSVG(score, color);
  const pill = $('#ratingPill');
  pill.textContent = t('rating' + cap(rating));
  pill.className = 'pill ' + RATING_PILL[rating];

  // Hedge
  const ratio = activeHedge(state.pair);
  $('#hedgeRatio').textContent = ratio + '%';
  $('#hedgeSub').textContent = t(isCustomMapping() ? 'customMapping' : 'hedgeSub');
  $('#segBarWrap').innerHTML = segBarHTML(score, state.mapping.applied);

  // Dimensions
  $$('.dim').forEach((card) => {
    const key = card.dataset.dim;
    const val = p.scores[key];
    card.querySelector('[data-dim-value]').textContent = val.toFixed(1);
    card.querySelector('[data-dim-bar]').style.width = clamp(val, 0, 100) + '%';
    card.querySelector('[data-dim-contrib]').textContent = (val * WEIGHTS[key]).toFixed(1);
  });

  // Advisory
  const adv = $('#advisory');
  adv.className = 'advisory' + (rating === 'high' ? ' warn' : rating === 'low' ? ' ok' : '');
  $('#advisoryText').textContent = t('advText' + cap(rating));
  $('#advRsi').textContent = 'RSI ' + p.rsi.toFixed(1);
  $('#advMacd').textContent = 'MACD ' + (p.macd >= 0 ? '+' : '') + p.macd.toFixed(4);

  // Chart
  $('#chartTitle').textContent = `${state.pair} · ${t('chartTitleSuffix')}`;
  $('#priceChart').innerHTML = priceChartSVG(state.pair, 380);
  attachPriceHover($('#priceChart'), $('#priceTooltip'), state.pair, 380);

  // Factor strip
  const factors = [
    [t('factorSpot'), fmt(p.spot, p.dec)],
    [t('factorMa5'), fmt(p.ma5, p.dec)],
    [t('factorMa30'), fmt(p.ma30, p.dec)],
    [t('factorBoll'), fmt(p.boll, p.dec)],
    [t('factorScore'), score.toFixed(1)],
    [t('factorHedge'), ratio + '%'],
  ];
  $('#factorStrip').innerHTML = factors.map(([k, v]) => `<div class="factor"><span class="micro">${esc(k)}</span><b>${esc(v)}</b></div>`).join('');

  $('#chatInput').placeholder = t('copilotInputPh', { pair: state.pair });

  renderAudit();
  renderChat();
  renderWhyFormula();
}

function renderAudit() {
  const empty = $('#auditEmpty');
  const data = $('#auditData');
  if (!state.audit) {
    empty.classList.remove('hidden');
    data.classList.add('hidden');
    return;
  }
  const p = PAIRS[state.pair];
  const a = state.audit;
  empty.classList.add('hidden');
  data.classList.remove('hidden');
  $('#auditSummary').textContent = `${t('auditDone')} · ${a.name}`;
  $('#audExposure').textContent = p.symbol + Math.round(a.notional).toLocaleString('en-US');
  $('#audTenor').textContent = `${a.days} ${t('auditDays')}`;
  $('#audMargin').textContent = `${a.margin}%`;
  $('#audRec').textContent = `${a.ratio}%`;
  const extra = [];
  if (a.cnhAtRisk) extra.push(`${t('auditCnh')}: ¥${Math.round(a.cnhAtRisk).toLocaleString('en-US')}`);
  if (a.extractionMode) extra.push(a.extractionMode);
  extra.push(t(a.simulated ? 'auditSimNote' : 'auditParsedNote'));
  if (a.summary) extra.push(String(a.summary).replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim());
  if (a.aiContractReview) {
    const review = a.aiContractReview;
    const bits = [review.executive_summary, review.risk_review, review.settlement_analysis].filter(Boolean);
    if (Array.isArray(review.hedge_recommendations) && review.hedge_recommendations.length) {
      bits.push(review.hedge_recommendations.join(' · '));
    }
    if (bits.length) extra.push(`${t('auditAiReview')}: ${bits.join(' ')}`);
  }
  $('#auditNote').textContent = extra.join('\n');
  $('#auditNote').style.whiteSpace = 'pre-line';
}

function metricRow(m, rev) {
  const scale = rev / 100000;
  const nameKey = { vol: 'mVol', var: 'mVar', mdd: 'mdd', sharpe: 'sharpe', total: 'total' }[m.key] || m.key;
  let bench, nova, delta;
  if (m.key === 'vol') {
    bench = `${m.bench.toFixed(2)}%`; nova = `${m.nova.toFixed(2)}%`;
    delta = `${m.delta > 0 ? '+' : ''}${m.delta.toFixed(2)} pp`;
  } else if (m.key === 'var') {
    bench = '-' + cny(Math.abs(m.bench)); nova = '-' + cny(Math.abs(m.nova));
    delta = '+' + cny(Math.abs(m.delta));
  } else if (m.key === 'mdd') {
    bench = `${m.bench.toFixed(2)}%`; nova = `${m.nova.toFixed(2)}%`;
    delta = `${m.delta > 0 ? '+' : ''}${m.delta.toFixed(2)} pp`;
  } else if (m.key === 'sharpe') {
    bench = m.bench.toFixed(2); nova = m.nova.toFixed(2);
    delta = `${m.delta > 0 ? '+' : ''}${m.delta.toFixed(2)}`;
  } else {
    bench = cny(m.bench); nova = cny(m.nova);
    delta = `${m.delta > 0 ? '+' : ''}${cny(m.delta)}`;
  }
  return { name: t(nameKey), bench, nova, delta, better: 'nova' };
}

function renderBacktest() {
  const rev = state.btRevenue;
  const scale = rev / 100000;
  const data = (BT_DATA && Math.abs(BT_DATA.revenue - rev) < 1) ? BT_DATA : null;
  BT_SERIES = data ? data.rows : genEquity(rev);

  $('#btRevenueVal').textContent = num(rev);
  $('#btRevenue').value = rev;
  $('#btSourceLabel').textContent = t(backend.online ? 'dataSourceBackend' : 'dataSourceFallback');
  $('#btDays').textContent = String(data ? data.horizon : 180);
  $('#btDaily').textContent = money(data ? data.kpis.dailyFlow : rev / 30);
  $('#btNovaTotal').textContent = cny(data ? data.kpis.novaTotal : 24.528 * rev);
  $('#btNovaTotalSub').textContent = t('btNovaTotalSub', { delta: cny(data ? data.kpis.delta : 56800 * scale) });
  const up = data ? data.kpis.sharpeUplift : 0.41;
  $('#btSharpe').textContent = (up >= 0 ? '+' : '') + up.toFixed(3);

  $('#equityChart').innerHTML = equityChartSVG(340);
  attachEquityHover($('#equityChart'), $('#equityTooltip'), 340);

  const rows = data ? data.metrics.map((m) => metricRow(m, rev)) : [
    { name: t('mVol'), bench: '4.82%', nova: '4.13%', delta: '-0.69 pp', better: 'nova' },
    { name: t('mVar'), bench: '-' + cny(9860 * scale), nova: '-' + cny(7420 * scale), delta: '+' + cny(2440 * scale), better: 'nova' },
    { name: t('mdd'), bench: '-3.24%', nova: '-2.41%', delta: '+0.83 pp', better: 'nova' },
    { name: t('sharpe'), bench: '0.42', nova: '0.83', delta: '+0.41', better: 'nova' },
    { name: t('total'), bench: cny(23.96 * rev), nova: cny(24.528 * rev), delta: '+' + cny(56800 * scale), better: 'nova' },
  ];
  $('#btTableBody').innerHTML = rows.map((r) => `<tr>
      <td>${esc(r.name)}</td>
      <td class="${r.better === 'bench' ? 'better' : ''}">${esc(r.bench)}</td>
      <td class="${r.better === 'nova' ? 'better' : ''}">${esc(r.nova)}</td>
      <td class="delta">${esc(r.delta)}</td>
    </tr>`).join('');
}

/* ────────────────────────── Chat ────────────────────────── */
function isChatOpen() {
  const panel = $('#copilotPanel');
  return !!panel && panel.classList.contains('open');
}

/* Draggable frosted-glass FAB (desktop only) */
const FAB_POS_KEY = 'nova-fab-pos';
const DESKTOP_MQ = window.matchMedia('(min-width: 641px)');
let fabPos = null;
let fabDrag = null;
let fabDragMovedAt = 0;

function clampFabPos(left, top) {
  const fab = $('#copilotFab');
  const w = fab ? fab.offsetWidth || 76 : 76;
  const h = fab ? fab.offsetHeight || 76 : 76;
  const pad = 8;
  return {
    left: Math.min(Math.max(pad, left), Math.max(pad, window.innerWidth - w - pad)),
    top: Math.min(Math.max(pad, top), Math.max(pad, window.innerHeight - h - pad)),
  };
}

function applyFabPos(pos) {
  const fab = $('#copilotFab');
  if (!fab) return;
  if (!pos || !DESKTOP_MQ.matches) {
    fab.style.left = '';
    fab.style.top = '';
    fab.style.right = '';
    fab.style.bottom = '';
    return;
  }
  const c = clampFabPos(pos.left, pos.top);
  fabPos = c;
  fab.style.left = c.left + 'px';
  fab.style.top = c.top + 'px';
  fab.style.right = 'auto';
  fab.style.bottom = 'auto';
}

function saveFabPos() {
  try { localStorage.setItem(FAB_POS_KEY, JSON.stringify(fabPos)); } catch (e) { /* ignore */ }
}

function loadFabPos() {
  if (!DESKTOP_MQ.matches) return null;
  try {
    const raw = localStorage.getItem(FAB_POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p && Number.isFinite(p.left) && Number.isFinite(p.top)) return p;
  } catch (e) { /* ignore */ }
  return null;
}

/* Resizable chat panel (desktop only): drag the top-left grip, bottom-right corner stays anchored */
const CHAT_SIZE_KEY = 'nova-chat-size';
const CHAT_MIN_W = 360;
const CHAT_MIN_H = 420;
const CHAT_DEFAULT = { w: 404, h: 660 };
let chatSize = null;
let chatResize = null;

function clampChatSize(w, h) {
  const maxW = Math.min(720, Math.max(CHAT_MIN_W, window.innerWidth - 24));
  const maxH = Math.max(CHAT_MIN_H, window.innerHeight - 24);
  return {
    w: Math.round(Math.min(Math.max(CHAT_MIN_W, w), maxW)),
    h: Math.round(Math.min(Math.max(CHAT_MIN_H, h), maxH)),
  };
}

function applyChatSize() {
  const panel = $('#copilotPanel');
  if (!panel) return;
  if (!chatSize || !DESKTOP_MQ.matches) {
    panel.style.width = '';
    panel.style.height = '';
    panel.classList.remove('compact');
    if (DESKTOP_MQ.matches && panel.offsetHeight > 0 && panel.offsetHeight < 540) panel.classList.add('compact');
    return;
  }
  chatSize = clampChatSize(chatSize.w, chatSize.h);
  panel.style.width = chatSize.w + 'px';
  panel.style.height = chatSize.h + 'px';
  panel.classList.toggle('compact', chatSize.h < 540);
}

function saveChatSize() {
  try { localStorage.setItem(CHAT_SIZE_KEY, JSON.stringify(chatSize)); } catch (e) { /* ignore */ }
}

function loadChatSize() {
  if (!DESKTOP_MQ.matches) return null;
  try {
    const raw = localStorage.getItem(CHAT_SIZE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p && Number.isFinite(p.w) && Number.isFinite(p.h)) return { w: p.w, h: p.h };
  } catch (e) { /* ignore */ }
  return null;
}

function initChatResize() {
  const panel = $('#copilotPanel');
  const handle = $('#chatResize');
  if (!panel || !handle) return;
  const saved = loadChatSize();
  if (saved) chatSize = clampChatSize(saved.w, saved.h);
  applyChatSize();

  handle.addEventListener('pointerdown', (e) => {
    if (!DESKTOP_MQ.matches || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const r = panel.getBoundingClientRect();
    chatResize = {
      id: e.pointerId, startX: e.clientX, startY: e.clientY,
      right: r.right, bottom: r.bottom, startW: r.width, startH: r.height,
    };
    panel.classList.add('resizing');
    document.body.classList.add('chat-resizing');
    try { handle.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });

  handle.addEventListener('pointermove', (e) => {
    if (!chatResize || e.pointerId !== chatResize.id) return;
    const edge = 12;
    const maxW = Math.min(720, Math.max(CHAT_MIN_W, chatResize.right - edge));
    const maxH = Math.max(CHAT_MIN_H, chatResize.bottom - edge);
    const w = Math.round(Math.min(Math.max(CHAT_MIN_W, chatResize.startW + (chatResize.startX - e.clientX)), maxW));
    const h = Math.round(Math.min(Math.max(CHAT_MIN_H, chatResize.startH + (chatResize.startY - e.clientY)), maxH));
    chatSize = { w, h };
    panel.classList.toggle('compact', h < 540);
    panel.style.left = (chatResize.right - w) + 'px';
    panel.style.top = (chatResize.bottom - h) + 'px';
    panel.style.width = w + 'px';
    panel.style.height = h + 'px';
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  });

  const endResize = (e) => {
    if (!chatResize || e.pointerId !== chatResize.id) return;
    chatResize = null;
    panel.classList.remove('resizing');
    document.body.classList.remove('chat-resizing');
    try { handle.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (chatSize) saveChatSize();
  };
  handle.addEventListener('pointerup', endResize);
  handle.addEventListener('pointercancel', endResize);

  // Double-click the grip to restore the default size
  handle.addEventListener('dblclick', () => {
    if (!DESKTOP_MQ.matches) return;
    chatSize = { ...CHAT_DEFAULT };
    saveChatSize();
    applyChatSize();
    if (isChatOpen()) positionChatPanel();
  });
}

function syncFabAria() {
  const fab = $('#copilotFab');
  if (!fab) return;
  fab.setAttribute('aria-label', t(isChatOpen() ? 'fabCollapse' : 'fabLabel'));
}

function positionChatPanel() {
  const panel = $('#copilotPanel');
  const fab = $('#copilotFab');
  if (!panel || !fab) return;
  if (!DESKTOP_MQ.matches) {
    panel.style.left = '';
    panel.style.top = '';
    panel.style.right = '';
    panel.style.bottom = '';
    panel.style.transformOrigin = '';
    return;
  }
  const fr = fab.getBoundingClientRect();
  const pw = panel.offsetWidth || 404;
  const ph = panel.offsetHeight || Math.min(660, window.innerHeight - 150);
  const gap = 14;
  const edge = 12;
  const maxTop = Math.max(edge, window.innerHeight - ph - edge);
  let left = Math.min(Math.max(edge, fr.right - pw), Math.max(edge, window.innerWidth - pw - edge));
  let top = fr.top - gap - ph;
  let originY = 'bottom';
  if (top < edge) {
    const below = fr.bottom + gap;
    if (below + ph <= window.innerHeight - edge) {
      top = below;
      originY = 'top';
    } else {
      // Neither above nor below fits: open beside the FAB so it never covers it
      const fabCenterX = fr.left + fr.width / 2;
      if (fabCenterX < window.innerWidth / 2) {
        left = fr.right + gap;
        originY = 'bottom';
      } else {
        left = fr.left - gap - pw;
        originY = 'bottom';
      }
      left = Math.min(Math.max(edge, left), Math.max(edge, window.innerWidth - pw - edge));
      top = Math.min(Math.max(edge, fr.top - 40), maxTop);
    }
  }
  const originX = fr.left + fr.width / 2 < left + pw / 2 ? 'left' : 'right';
  panel.style.left = left + 'px';
  panel.style.top = top + 'px';
  panel.style.right = 'auto';
  panel.style.bottom = 'auto';
  panel.style.transformOrigin = originY + ' ' + originX;
}

function initFabDrag() {
  const fab = $('#copilotFab');
  if (!fab) return;
  const saved = loadFabPos();
  if (saved) applyFabPos(saved);

  fab.addEventListener('pointerdown', (e) => {
    if (!DESKTOP_MQ.matches || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const r = fab.getBoundingClientRect();
    fabDrag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, left: r.left, top: r.top, moved: false };
    fab.style.left = r.left + 'px';
    fab.style.top = r.top + 'px';
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
    try { fab.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });

  fab.addEventListener('pointermove', (e) => {
    if (!fabDrag || e.pointerId !== fabDrag.id) return;
    const dx = e.clientX - fabDrag.startX;
    const dy = e.clientY - fabDrag.startY;
    if (!fabDrag.moved && Math.hypot(dx, dy) < 5) return;
    fabDrag.moved = true;
    fab.classList.add('dragging');
    applyFabPos({ left: fabDrag.left + dx, top: fabDrag.top + dy });
    if (isChatOpen()) positionChatPanel();
  });

  const endDrag = (e) => {
    if (!fabDrag || e.pointerId !== fabDrag.id) return;
    const moved = fabDrag.moved;
    fabDrag = null;
    fab.classList.remove('dragging');
    try { fab.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (moved) {
      fabDragMovedAt = Date.now();
      saveFabPos();
    } else {
      applyFabPos(fabPos);
    }
    if (isChatOpen()) positionChatPanel();
  };
  fab.addEventListener('pointerup', endDrag);
  fab.addEventListener('pointercancel', endDrag);

  window.addEventListener('resize', () => {
    if (!DESKTOP_MQ.matches) {
      applyFabPos(null);
      applyChatSize();
      positionChatPanel();
      return;
    }
    if (fabPos) applyFabPos(fabPos);
    applyChatSize();
    if (isChatOpen()) positionChatPanel();
  });
}

function openChat(opts = {}) {
  const panel = $('#copilotPanel');
  const fab = $('#copilotFab');
  if (!panel || !fab) return;
  applyChatSize();
  positionChatPanel();
  panel.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  fab.classList.add('active');
  fab.setAttribute('aria-expanded', 'true');
  document.body.classList.add('chat-open');
  const badge = $('#fabBadge');
  if (badge) badge.classList.add('hide');
  renderChat();
  syncFabAria();
  if (opts.focus !== false && window.matchMedia('(min-width: 641px)').matches) {
    setTimeout(() => $('#chatInput')?.focus(), 140);
  }
}

function closeChat() {
  const panel = $('#copilotPanel');
  const fab = $('#copilotFab');
  if (!panel || !fab) return;
  panel.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  fab.classList.remove('active');
  fab.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('chat-open');
  syncFabAria();
  try { fab.focus({ preventScroll: true }); } catch (e) { /* older browsers */ }
}

function toggleChat() {
  if (isChatOpen()) closeChat(); else openChat();
}

function getChat(pairKey) {
  if (!state.chats[pairKey]) state.chats[pairKey] = [{ role: 'assistant', kind: 'welcome' }];
  return state.chats[pairKey];
}

function parseAmount(text) {
  const m = text.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(million|mn|m\b|万|k\b|thousand)?/i);
  if (!m) return null;
  let v = parseFloat(m[1]);
  const u = (m[2] || '').toLowerCase();
  if (u === 'million' || u === 'mn' || u === 'm') v *= 1e6;
  else if (u === 'k' || u === 'thousand') v *= 1e3;
  else if (u === '万') v *= 1e4;
  return v >= 1000 ? v : null;
}

function messageHTML(msg) {
  if (msg.role === 'user') {
    return `<div class="msg user"><div class="avatar">${state.lang === 'zh' ? '我' : 'ME'}</div><div class="bubble"><p>${esc(msg.text)}</p></div></div>`;
  }
  if (msg.kind === 'welcome') {
    return `<div class="msg assistant"><div class="avatar">N</div><div class="bubble"><p>${esc(t('chatWelcome1', { pair: state.pair }))}</p><p>${esc(t('chatWelcome2'))}</p></div></div>`;
  }
  if (msg.intent === 'pending') {
    return `<div class="msg assistant"><div class="avatar">N</div><div class="bubble"><p>${esc(msg.answer || t('chatThinking'))}</p></div></div>`;
  }
  const p = PAIRS[state.pair];
  const score = finalScore(state.pair).toFixed(1);
  const rating = t('rating' + cap(ratingOf(finalScore(state.pair))));
  const ratio = msg.ticket ? msg.ticket.ratio : activeHedge(state.pair);
  const intent = msg.intent || 'fx_in_scope';
  const classified = intent !== 'fx_in_scope';
  const intentKey = {
    greeting: 'intentGreeting',
    capability: 'intentCapability',
    irrelevant: 'intentIrrelevant',
    adjacent_finance: 'intentAdjacentFinance',
    kb_insufficient: 'intentKbInsufficient',
  }[intent];
  let html = '';
  if (classified) {
    if (intentKey) html += `<p class="intent-chip">${esc(t(intentKey))}</p>`;
    if (msg.answer) {
      const clean = String(msg.answer).replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim();
      if (clean) html += `<div class="real-answer">${esc(clean)}</div>`;
    }
    return `<div class="msg assistant"><div class="avatar">N</div><div class="bubble">${html}</div></div>`;
  }
  if (msg.ticket) {
    const tk = msg.ticket;
    html += `<p>${esc(t('replyTicketIntro', { pair: state.pair, score, rating, ratio }))}</p>`;
    html += `<div class="ticket">
      <div class="ticket-head"><span>${esc(t('ticketTitle'))}</span><span>${esc(state.pair)} · ${esc(new Date().toLocaleDateString(state.lang === 'zh' ? 'zh-CN' : 'en-US'))}</span></div>
      <div class="ticket-grid">
        <div class="ticket-cell"><span>${esc(t('ticketExposure'))}</span><b>${esc(p.symbol + Math.round(tk.amount).toLocaleString('en-US'))}</b></div>
        <div class="ticket-cell"><span>${esc(t('ticketHedgeRatio'))}</span><b class="accent">${ratio}%</b></div>
        <div class="ticket-cell"><span>${esc(t('ticketLock'))}</span><b class="accent">${esc(p.symbol + Math.round(tk.lock).toLocaleString('en-US'))}</b></div>
        <div class="ticket-cell"><span>${esc(t('ticketOpen'))}</span><b>${esc(p.symbol + Math.round(tk.open).toLocaleString('en-US'))}</b></div>
        <div class="ticket-cell"><span>${esc(t('ticketCny'))}</span><b>¥${Math.round(tk.cny).toLocaleString('en-US')}</b></div>
        <div class="ticket-cell"><span>${esc(t('factorSpot'))}</span><b>${fmt(p.spot, p.dec)}</b></div>
      </div>
    </div>`;
    html += `<p>${esc(t('replyTicketNote', { spot: fmt(p.spot, p.dec), ma5: fmt(p.ma5, p.dec) }))}</p>`;
  } else {
    html += `<p>${esc(t('replyGeneral', { pair: state.pair, score, rating, ratio, spot: fmt(p.spot, p.dec), ma5: fmt(p.ma5, p.dec) }))}</p>`;
  }
  if (msg.answer) {
    const clean = String(msg.answer).replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim();
    if (clean) html += `<div class="real-answer">${esc(clean)}</div>`;
  }
  if (msg.knowledgeReasoning) {
    const kr = msg.knowledgeReasoning;
    const bits = [kr.executive_summary, ...(kr.primary_risks || []), ...(kr.mitigations || [])].filter(Boolean);
    if (bits.length) html += `<div class="real-answer"><b>${esc(t('knowledgeReasonLabel'))}</b>\n${esc(bits.join('\n'))}</div>`;
  }
  const books = Array.isArray(msg.playbooks) && msg.playbooks.length ? msg.playbooks : [];
  if (books.length) {
    html += `<div class="playbook-tags">${books.map((doc) => `<span class="tag-chip">${esc(doc.title || doc.id || '')}</span>`).join('')}</div>`;
  }
  return `<div class="msg assistant"><div class="avatar">N</div><div class="bubble">${html}</div></div>`;
}

function renderChat() {
  const log = $('#chatLog');
  const msgs = getChat(state.pair);
  log.innerHTML = msgs.map(messageHTML).join('');
  log.scrollTop = log.scrollHeight;
}

function localTicket(clean) {
  const amount = parseAmount(clean);
  if (!amount) return null;
  const p = PAIRS[state.pair];
  const ratioPct = activeHedge(state.pair);
  const ratio = ratioPct / 100;
  const lock = amount * ratio;
  const open = amount - lock;
  const cnyVal = lock * p.ma5 + open * p.spot;
  return { amount, lock, open, cny: cnyVal, ratio: ratioPct };
}

async function sendChat(text) {
  const clean = text.trim();
  if (!clean) return;
  const promptBox = $('#chatPrompts');
  if (promptBox) promptBox.classList.add('is-hidden');
  const pairKey = state.pair;
  const msgs = getChat(pairKey);
  msgs.push({ role: 'user', text: clean });
  let ticket = null;
  let chatAnswer = '';
  let playbooks = [];
  let knowledgeReasoning = null;
  let intent = 'fx_in_scope';
  await ensureBackendReady();
  if (backend.online) {
    msgs.push({ role: 'assistant', kind: 'reply', ticket: null, answer: t('chatThinking'), intent: 'pending' });
    if (state.pair === pairKey) renderChat();
    try {
      const res = await apiPost('/api/chat', { message: clean, ...deskRequest(), pair: pairKey }, llmTimeout(30000, 120000));
      ticket = res && res.ticket ? { ...res.ticket } : null;
      chatAnswer = res && res.answer ? String(res.answer) : '';
      playbooks = Array.isArray(res && res.playbooks) ? res.playbooks : [];
      knowledgeReasoning = res && res.aiKnowledgeReasoning ? res.aiKnowledgeReasoning : null;
      intent = res && res.intent ? String(res.intent) : 'fx_in_scope';
      if (intent === 'fx_in_scope') state.enterprise = true;
      if (res && res.scores) PAIRS[pairKey].scores = { ...PAIRS[pairKey].scores, ...res.scores };
      if (res && res.riskExplanation) PAIRS[pairKey].riskScoreExplanation = res.riskExplanation;
      if (res && res.llmEnhanced) state.llmEnhanced = true;
    } catch (e) {
      ticket = localTicket(clean);
    }
    msgs.pop();
  } else {
    ticket = localTicket(clean);
  }
  msgs.push({ role: 'assistant', kind: 'reply', ticket, answer: chatAnswer || '', playbooks, knowledgeReasoning, intent });
  if (state.pair === pairKey) {
    renderChat();
    renderDesk();
  } else {
    renderChat();
  }
}

/* ────────────────────────── Sources / Why / Mapping ────────────────────────── */
function renderSources() {
  $('#sourceList').innerHTML = SOURCES.map((s) => `
    <div class="source-item">
      <div class="source-ic">${esc(s.tag)}</div>
      <div class="source-info">
        <div class="source-name">${esc(s.name[state.lang])}</div>
        <div class="source-desc">${esc(s.desc[state.lang])}</div>
      </div>
      <a class="btn btn-link btn-sm" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(t('btnOpenLink'))} <span class="ext">↗</span></a>
    </div>`).join('');
}

function renderWhyFormula() {
  const p = PAIRS[state.pair];
  const whyBackend = $('#whyBackend');
  const whyAi = $('#whyAi');
  if (whyBackend) {
    const text = String(p.riskScoreExplanation || '').replace(/\*\*/g, '').trim();
    whyBackend.textContent = text;
    whyBackend.style.display = text ? '' : 'none';
  }
  if (whyAi) {
    const text = String(p.aiRiskNarrative || '').replace(/\*\*/g, '').trim();
    whyAi.textContent = text;
    whyAi.style.display = text ? '' : 'none';
  }
  const rows = [
    { key: 'market', label: t('dimMarket'), weight: WEIGHTS.market, val: p.scores.market },
    { key: 'macro', label: t('dimMacro'), weight: WEIGHTS.macro, val: p.scores.macro },
    { key: 'policy', label: t('dimPolicy'), weight: WEIGHTS.policy, val: p.scores.policy },
    { key: 'knowledge', label: t('dimKnowledge'), weight: WEIGHTS.knowledge, val: p.scores.knowledge },
  ];
  const score = finalScore(state.pair);
  $('#whyFormula').innerHTML = rows.map((r) => `
    <div class="why-row">
      <span class="why-name">${esc(r.label)}</span>
      <b>${Math.round(r.weight * 100)}%</b>
      <div class="bar"><i style="width:${clamp(r.val, 0, 100)}%"></i></div>
      <span class="why-pts">${r.val.toFixed(1)} → ${(r.val * r.weight).toFixed(1)}</span>
    </div>`).join('') + `
    <div class="why-row" style="margin-top:4px;padding-top:10px;border-top:1px solid rgba(125,211,252,.12)">
      <span class="why-name" style="color:#eaf6ff;font-weight:700">${esc(t('whyFinal'))}</span>
      <b style="margin-left:auto;color:#5eead4;font-size:15px">${score.toFixed(1)} / 100</b>
    </div>`;
}

function syncMappingInputs() {
  const m = state.mapping.temp;
  $('#mapLowTh').value = m.lowTh; $('#mapHighTh').value = m.highTh;
  $('#mapLowRatio').value = m.lowRatio; $('#mapMedRatio').value = m.medRatio; $('#mapHighRatio').value = m.highRatio;
  updateMappingPreview();
}

function updateMappingPreview() {
  const m = state.mapping.temp;
  $('#mapLowThVal').textContent = m.lowTh;
  $('#mapHighThVal').textContent = m.highTh;
  $('#mapLowRatioVal').textContent = m.lowRatio + '%';
  $('#mapMedRatioVal').textContent = m.medRatio + '%';
  $('#mapHighRatioVal').textContent = m.highRatio + '%';
  const score = finalScore(state.pair);
  const previewRatio = hedgeFor(score, m);
  $('#mapPreviewBar').innerHTML = segBarHTML(score, m);
  $('#mapPreviewText').textContent = t('mapPreviewText', { score: score.toFixed(1), ratio: previewRatio });
}

function readMappingInputs() {
  const m = state.mapping.temp;
  m.lowTh = +$('#mapLowTh').value;
  m.highTh = Math.max(+$('#mapHighTh').value, m.lowTh + 1);
  m.lowRatio = +$('#mapLowRatio').value;
  m.medRatio = +$('#mapMedRatio').value;
  m.highRatio = +$('#mapHighRatio').value;
  updateMappingPreview();
}

/* ────────────────────────── Modal / toast helpers ────────────────────────── */
function openModal(id) {
  const el = $('#' + id);
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
}
function closeModals() {
  $$('.modal-overlay.open').forEach((el) => { el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); });
}
function toast(msg) {
  const stack = $('#toastStack');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<svg viewBox="0 0 24 24" class="ic"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg><span>${esc(msg)}</span>`;
  stack.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = 'all .25s'; }, 2400);
  setTimeout(() => el.remove(), 2750);
}

function nowTime() {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
}

function downloadFile(name, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 800);
  toast(t('toastDownload'));
}

/* ────────────────────────── Audit logic ────────────────────────── */
function simulateAudit(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const notional = 250000 + (hash % 16) * 100000;
  const days = [30, 60, 90][hash % 3];
  const margin = 10 + (hash % 13);
  state.audit = { name, notional, days, margin, ratio: activeHedge(state.pair), simulated: true };
}

function handleAuditFile(file) {
  if (!file) return;
  const lower = file.name.toLowerCase();
  const finalizeLocal = (parsed) => {
    if (parsed) state.audit = { name: file.name, ...parsed, ratio: activeHedge(state.pair), simulated: false };
    else simulateAudit(file.name);
    renderAudit();
    toast(t('toastAudit', { name: file.name }));
  };
  const sendBackend = async (text, fileBase64) => {
    await ensureBackendReady();
    if (!backend.online) return false;
    try {
      const res = await apiPost('/api/audit', {
        filename: file.name,
        text: text || '',
        fileBase64: fileBase64 || '',
        pair: state.pair,
        mapping: state.mapping.applied,
        apiKey: state.apiKey,
        provider: state.provider,
      }, llmTimeout(30000, 90000));
      if (!res || typeof res.notional !== 'number') return false;
      state.audit = {
        name: res.name || file.name,
        notional: res.notional,
        days: res.days,
        margin: res.margin,
        ratio: res.ratio,
        simulated: !!res.simulated,
        summary: res.summary || '',
        extractionMode: res.extractionMode || '',
        cnhAtRisk: res.cnhAtRisk || 0,
        aiContractReview: res.aiContractReview || null,
      };
      if (res.llmEnhanced) state.llmEnhanced = true;
      renderAudit();
      toast(t('toastAudit', { name: state.audit.name }));
      return true;
    } catch (e) {
      return false;
    }
  };
  if ((lower.endsWith('.txt') || lower.endsWith('.csv')) && file.size < 2_000_000) {
    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || '');
      if (await sendBackend(text)) return;
      const total = text.match(/invoice\s*total[^0-9]{0,20}([A-Z]{3})?\s*([\d,]+(?:\.\d+)?)/i);
      const terms = text.match(/(?:payment\s*terms?|net)[^0-9]{0,15}(\d{1,3})\s*days?/i) || text.match(/(\d{1,3})\s*days?/i);
      const gm = text.match(/gross\s*margin[^0-9]{0,10}([\d.]+)\s*%?/i);
      if (total) {
        finalizeLocal({
          notional: parseFloat(total[2].replace(/,/g, '')) || 1250000,
          days: terms ? parseInt(terms[1], 10) : 90,
          margin: gm ? Math.round(parseFloat(gm[1])) : 14,
        });
      } else finalizeLocal(null);
    };
    reader.onerror = () => finalizeLocal(null);
    reader.readAsText(file);
  } else if (backend.online) {
    const reader = new FileReader();
    reader.onload = async () => {
      const bytes = new Uint8Array(reader.result || []);
      let binary = '';
      bytes.forEach((b) => { binary += String.fromCharCode(b); });
      const ok = await sendBackend('', btoa(binary));
      if (!ok) finalizeLocal(null);
    };
    reader.onerror = () => finalizeLocal(null);
    reader.readAsArrayBuffer(file);
  } else {
    finalizeLocal(null);
  }
}

function sampleInvoiceText() {
  const p = PAIRS[state.pair];
  return [
    'CROSS-BORDER TRADE INVOICE — SAMPLE (parser-friendly)',
    `Currency pair desk: ${state.pair}`,
    '',
    'Invoice No.: NOVA-2026-0418',
    'Seller: Nova Export Trading Co., Ltd.',
    'Buyer: Offshore Retail Partner LLC',
    '',
    `Invoice Total: ${p.baseCcy} 1,250,000.00`,
    'Payment terms: 90 days',
    'Gross margin: 14%',
  ].join('\n');
}

/* ────────────────────────── Events ────────────────────────── */
function bindEvents() {
  // Tabs
  $$('.nav-pill').forEach((btn) => btn.addEventListener('click', () => {
    $$('.nav-pill').forEach((b) => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
    $$('.tab-panel').forEach((p) => p.classList.remove('active'));
    $('#tab-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'backtest') { renderBacktest(); }
  }));
  const guidance = $('#guidanceDialog');
  const guidanceButton = $('#openGuidance');
  guidanceButton.addEventListener('click', () => guidance.showModal());
  guidance.addEventListener('close', () => guidanceButton.focus({ preventScroll: true }));
  // Language
  $$('.lang-switch button').forEach((b) => b.addEventListener('click', () => {
    if (state.lang === b.dataset.lang) return;
    state.lang = b.dataset.lang;
    localStorage.setItem('nova-lang', state.lang);
    applyI18n();
    renderSources();
    renderSidebar();
    renderDesk();
    renderBacktest();
    updateMappingPreview();
    closeModals();
  }));

  // Pairs
  $$('.pair-btn').forEach((b) => b.addEventListener('click', () => {
    if (state.pair === b.dataset.pair) return;
    state.pair = b.dataset.pair;
    state.audit = null;
    renderSidebar();
    renderDesk();
  }));

  // Sidebar inputs
  $('#grossInput').addEventListener('change', (e) => {
    const v = Math.max(0, parseFloat(e.target.value) || 0);
    e.target.value = v;
    if (backend.online) refreshDeskFromBackend();
  });
  $('#vatSlider').addEventListener('input', (e) => { $('#vatValue').textContent = e.target.value + '%'; });
  $('#vatSlider').addEventListener('change', () => { if (backend.online) refreshDeskFromBackend(); });
  $('#providerSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.provider = b.dataset.provider;
    $$('#providerSeg button').forEach((x) => x.classList.toggle('active', x === b));
    if (backend.online && state.apiKey) refreshDeskFromBackend();
  });
  $('#apiKey').addEventListener('change', (e) => {
    state.apiKey = e.target.value.trim();
    if (!state.apiKey) state.llmEnhanced = false;
    renderDesk();
    if (backend.online) refreshDeskFromBackend();
  });
  $('#apiKey').addEventListener('input', (e) => {
    state.apiKey = e.target.value.trim();
    if (!state.apiKey) state.llmEnhanced = false;
    renderDesk();
  });
  $$('[data-ingest]').forEach((b) => b.addEventListener('click', async () => {
    const label = b.textContent.trim();
    if (backend.online) {
      try {
        if (b.dataset.ingest === 'snapshot') await refreshDeskFromBackend();
        else await apiGet('/api/macro', 30000);
        await refreshDeskFromBackend();
      } catch (e) { /* keep the toast even if a feed is slow */ }
    }
    toast(t('toastIngest', { source: label }));
    state.updated = nowTime();
    $('#updatedTime').textContent = state.updated;
  }));

  // Refresh
  $('#btnRefresh').addEventListener('click', () => {
    state.updated = nowTime();
    $('#updatedTime').textContent = state.updated;
    renderSidebar();
    renderDesk();
    if (backend.online) refreshDeskFromBackend();
    toast(t('toastRefresh', { pair: state.pair }));
  });

  // Modals open
  $('#openSources').addEventListener('click', () => { renderSources(); openModal('modalSources'); });
  $('#btnMapping').addEventListener('click', () => {
    state.mapping.temp = { ...state.mapping.applied };
    syncMappingInputs();
    openModal('modalMapping');
  });
  $('#btnWhy').addEventListener('click', () => { renderWhyFormula(); openModal('modalWhy'); });
  $('#btnExpandChart').addEventListener('click', () => {
    $('#modalChartTitle').textContent = `${state.pair} · ${t('chartTitleSuffix')}`;
    const wrap = $('#modalChartWrap');
    let tip = $('#modalTooltip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tooltip'; tip.id = 'modalTooltip'; wrap.appendChild(tip); }
    $('#modalChartBody').innerHTML = priceChartSVG(state.pair, 440);
    attachPriceHover($('#modalChartBody'), tip, state.pair, 440);
    openModal('modalChart');
  });
  $('#btnBtExpand').addEventListener('click', () => {
    $('#modalChartTitle').textContent = t('btChartTitle');
    const wrap = $('#modalChartWrap');
    let tip = $('#modalTooltip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tooltip'; tip.id = 'modalTooltip'; wrap.appendChild(tip); }
    $('#modalChartBody').innerHTML = equityChartSVG(440);
    attachEquityHover($('#modalChartBody'), tip, 440);
    openModal('modalChart');
  });
  $$('[data-close]').forEach((b) => b.addEventListener('click', closeModals));
  $$('.modal-overlay').forEach((ov) => ov.addEventListener('click', (e) => { if (e.target === ov) closeModals(); }));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape'||guidance.open) return;
    if ($$('.modal-overlay.open').length) closeModals();
    else if (isChatOpen()) closeChat();
  });

  // Mapping modal
  ['mapLowTh', 'mapHighTh', 'mapLowRatio', 'mapMedRatio', 'mapHighRatio'].forEach((id) => {
    $('#' + id).addEventListener('input', readMappingInputs);
  });
  $('#btnMapApply').addEventListener('click', () => {
    state.mapping.applied = { ...state.mapping.temp };
    if (backend.online) {
      apiPost('/api/mapping', { mapping: state.mapping.applied, pair: state.pair })
        .then((res) => { if (res && res.mapping) state.mapping.applied = { ...res.mapping }; })
        .catch(() => {})
        .finally(() => { renderDesk(); renderSidebar(); updateMappingPreview(); });
    }
    renderDesk();
    renderSidebar();
    updateMappingPreview();
    toast(t('toastApplied'));
  });
  $('#btnMapReset').addEventListener('click', () => {
    state.mapping.temp = { ...DEFAULT_MAP };
    state.mapping.applied = { ...DEFAULT_MAP };
    syncMappingInputs();
    if (backend.online) apiPost('/api/mapping', { mapping: DEFAULT_MAP, pair: state.pair }).catch(() => {});
    renderDesk();
    renderSidebar();
    toast(t('toastReset'));
  });

  // External links
  $('#btnYahoo').addEventListener('click', () => window.open('https://finance.yahoo.com/quote/USDCNH=X', '_blank', 'noopener'));
  $('#btnBtYahoo').addEventListener('click', () => window.open('https://finance.yahoo.com/quote/USDCNH=X', '_blank', 'noopener'));

  // CSV exports
  $('#btnCsv').addEventListener('click', () => {
    const s = genSeries(state.pair).candles;
    const csv = ['date,open,high,low,close,ma5,volume', ...s.map((d) => [fmtDate(d.date), d.open, d.high, d.low, d.close, d.ma5, d.volume].join(','))].join('\n');
    downloadFile(`nova_${state.pair.replace('/', '_')}_30d.csv`, csv, 'text/csv;charset=utf-8');
  });
  $('#btnBtCsv').addEventListener('click', () => {
    const csv = ['day,benchmark_cnh,nova_cnh', ...BT_SERIES.map((r) => [r.i + 1, r.bench.toFixed(2), r.nova.toFixed(2)].join(','))].join('\n');
    downloadFile('nova_backtest_180d.csv', csv, 'text/csv;charset=utf-8');
  });

  // Audit
  const dz = $('#dropzone');
  const fileInput = $('#auditFile');
  dz.addEventListener('click', (e) => { if (e.target.closest('button')) return; fileInput.click(); });
  dz.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  fileInput.addEventListener('change', (e) => { if (e.target.files && e.target.files[0]) handleAuditFile(e.target.files[0]); e.target.value = ''; });
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault(); dz.classList.remove('drag');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleAuditFile(e.dataTransfer.files[0]);
  });
  $('#btnTrySample').addEventListener('click', async (e) => {
    e.stopPropagation();
    const name = `nova_invoice_sample_${state.pair.replace('/', '_')}.txt`;
    if (backend.online) {
      try {
        const res = await apiPost('/api/audit', {
          filename: name,
          text: sampleInvoiceText(),
          pair: state.pair,
          mapping: state.mapping.applied,
          apiKey: state.apiKey,
          provider: state.provider,
        }, llmTimeout(30000, 90000));
        if (res && typeof res.notional === 'number') {
          state.audit = {
            name: res.name || name,
            notional: res.notional,
            days: res.days,
            margin: res.margin,
            ratio: res.ratio,
            simulated: !!res.simulated,
            summary: res.summary || '',
            extractionMode: res.extractionMode || '',
            cnhAtRisk: res.cnhAtRisk || 0,
            aiContractReview: res.aiContractReview || null,
          };
          if (res.llmEnhanced) state.llmEnhanced = true;
          renderAudit();
          toast(t('toastAudit', { name: state.audit.name }));
          return;
        }
      } catch (err) { /* fall through to local sample */ }
    }
    state.audit = { name, notional: 1250000, days: 90, margin: 14, ratio: activeHedge(state.pair), simulated: true };
    renderAudit();
    toast(t('toastAudit', { name: state.audit.name }));
  });
  $('#btnSample').addEventListener('click', () => {
    downloadFile(`nova_invoice_sample_${state.pair.replace('/', '_')}.txt`, sampleInvoiceText());
  });

  // Chat widget
  initFabDrag();
  initChatResize();
  $('#copilotFab').addEventListener('click', (e) => {
    if (Date.now() - fabDragMovedAt < 250) { e.preventDefault(); return; }
    toggleChat();
  });
  $('#btnCloseChat').addEventListener('click', closeChat);
  $('#chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#chatInput');
    if (!input.value.trim()) return;
    sendChat(input.value);
    input.value = '';
  });
  $('#btnClearChat').addEventListener('click', () => {
    state.chats[state.pair] = [{ role: 'assistant', kind: 'welcome' }];
    renderPromptChips();
    renderChat();
  });

  // Backtest revenue
  let btTimer = null;
  $('#btRevenue').addEventListener('input', (e) => {
    state.btRevenue = +e.target.value;
    renderBacktest();
    if (backend.online) {
      clearTimeout(btTimer);
      btTimer = setTimeout(() => {
        const rev = state.btRevenue;
        apiPost('/api/backtest', { revenue: rev })
          .then((res) => { if (res && res.rows) { BT_DATA = res; renderBacktest(); } })
          .catch(() => {});
      }, 180);
    }
  });
}

/* ────────────────────────── Boot ────────────────────────── */
async function boot() {
  applyI18n();
  renderSources();
  renderSidebar();
  renderDesk();
  renderBacktest();
  updateMappingPreview();
  bindEvents();
  // Default landing state on desktop: Copilot panel open (unless a preview hook or ?chat=0 asks otherwise)
  if (DESKTOP_MQ.matches && !params.get('demo') && params.get('chat') !== '0') {
    openChat({ focus: false });
  }
  if (!params.get('demo')) $('#guidanceDialog').showModal();
  await ensureBackendReady();
  if (backend.online) {
    renderSources();
    renderSidebar();
    renderDesk();
    renderBacktest();
    updateMappingPreview();
  }
  const qp = params.get('pair');
  if (qp && PAIRS[qp] && qp !== state.pair) {
    state.pair = qp;
    renderSidebar();
    renderDesk();
  }
  if (params.get('tab') === 'backtest') {
    const btn = $('.nav-pill[data-tab="backtest"]');
    if (btn) btn.click();
  }
  // Optional preview hooks (?demo=chat|audit|mapping|sources&scroll=chat|audit)
  const demo = params.get('demo');
  if (demo === 'chat') {
    openChat({ focus: false });
    sendChat(state.lang === 'zh'
      ? '下个月有一笔 100 万美元回款，今天应该锁定多少？'
      : 'We have a 1 million USD payout next month — what should we lock today?');
  } else if (demo === 'openchat') {
    openChat({ focus: false });
  } else if (demo === 'audit') {
    state.audit = { name: `nova_invoice_sample_${state.pair.replace('/', '_')}.txt`, notional: 1250000, days: 90, margin: 14, ratio: activeHedge(state.pair), simulated: true };
    renderAudit();
  } else if (demo === 'mapping') {
    state.mapping.temp = { ...state.mapping.applied };
    syncMappingInputs();
    openModal('modalMapping');
  } else if (demo === 'sources') {
    renderSources();
    openModal('modalSources');
  }
  const scrollTo = params.get('scroll');
  if (scrollTo === 'copilot' || scrollTo === 'chat') {
    openChat({ focus: false });
  } else if (scrollTo) {
    const target = { audit: '#auditResult', chart: '#priceChartWrap' }[scrollTo];
    if (target) setTimeout(() => $(target)?.scrollIntoView({ block: 'center' }), 60);
  }
  if (params.get('debug') === 'size') {
    setTimeout(() => {
      const vw = document.documentElement.clientWidth;
      const bad = [];
      $$('body *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1)) {
          const cls = (typeof el.className === 'string' ? el.className : '').split(' ').filter(Boolean)[0] || '';
          bad.push(`${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}[${Math.round(r.width)}@${Math.round(r.left)}]`);
        }
      });
      document.title = `${document.documentElement.scrollWidth}x${document.documentElement.scrollHeight} vw=${vw} | ${bad.slice(0, 8).join(' ')}`;
    }, 300);
  }
}

boot();
