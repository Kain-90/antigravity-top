(() => {
  const POLL_ACTIVE_MS = 1500;
  const POLL_OVERVIEW_MS = 2000;
  const POLL_USAGE_MS = 5000;
  const POLL_QUOTA_MS = 15000;
  const POLL_BG_MS = 30000;
  const POLL_HIDDEN_MS = 10000;
  const PREFS_KEY = 'antigravity_top_prefs_v1';

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const currentConv = () => window.sidecar?.conversationId || params.get('conversationId') || '';

  const I18N = {
    zh: {
      title: 'Top',
      tabOverview: '总览',
      tabQuota: '额度',
      tabContext: '上下文',
      tabLedger: '费用',
      ovQuota: '模型额度',
      ovCtx: '对话上下文',
      ovBurn: '用量与费用',
      costEst: '估算费用',
      cacheSaved: (v) => `缓存节省 ${v}`,
      jumpQuota: '查看全部',
      jumpCtx: '查看详情',
      jumpLedger: '查看明细',
      quotaUnavailable: '暂未获取到额度信息。请在 Antigravity 桌面端中查看。',
      quotaRemaining: (p) => `剩余 ${p}%`,
      quotaUsed: (p) => `已用 ${p}%`,
      quotaResetIn: (cd, clk) => `${cd}后重置 · ${clk}`,
      quotaIdle: '满额 · 未开始计时',
      paceFull: '满额',
      paceSteady: '平稳',
      paceFast: '消耗偏快',
      paceLow: '余量偏低',
      paceCritical: '即将耗尽',
      srcCore: '总览',
      srcCtx: '上下文',
      srcLedger: '费用',
      qPlanLabel: '当前订阅与额度',
      qSyncAt: (t) => `同步于 ${t}`,
      qCredits: (p, f) => `Prompt Credits ${p} · Flow Credits ${f}`,
      qTimeBarLbl: '周期剩余时间',
      qModelsToggle: (n) => `包含 ${n} 个模型`,
      qCorr5h: (usd, calls) => `近 5 小时估算 ${usd}，${calls} 次请求`,
      qCorr7d: (usd, calls) => `近 7 天估算 ${usd}，${calls} 次请求`,
      ovBurn5h: '近 5 小时',
      ovBurn7d: '近 7 天',
      convsUnit: (n) => `${n} 个对话`,
      ovCtxWaiting: '当前对话暂无记录，发送消息后会显示。',
      ovSettings: '总览显示项与排序',
      ovAllHidden: '已隐藏所有总览项。打开右上角设置可重新显示。',
      moveUp: '上移',
      moveDown: '下移',
      refreshBtn: '立即刷新',
      refreshed: '已刷新',
      statusActive: '对话运行中',
      statusIdle: '空闲',
      orchBadge: '多模型协同',
      settingsBtn: '设置',
      customizeTitle: '设置',
      reset: '恢复默认',
      limit: '窗口上限',
      autoLimit: '自动识别',
      lang: '界面语言',
      warn: '警告阈值',
      danger: '危险阈值',
      emptyTitle: '暂无上下文记录',
      emptyDesc: '发送消息或切换到已有记录的对话后，这里会显示上下文占用情况。',
      warnState: '占用偏高',
      dangerState: '接近上限',
      remaining: (v) => `剩余 ${v}`,
      nextTurn: (v) => `下轮预估 ${v}`,
      kpiCache: '缓存命中率',
      kpiCacheSub: (v) => `命中 ${v}`,
      kpiDelta: '上次增量',
      kpiDeltaSub: (calls, tools) => `${calls} 次请求 · ${tools} 次工具`,
      kpiOutput: '本次输出',
      kpiOutputSub: (v) => `累计 ${v}`,
      secBreakdown: '上下文构成',
      secTimeline: '上下文增长趋势',
      secConsumers: '高占用记录',
      secSession: '对话统计',
      toolsToggle: (n) => `工具输出明细，共 ${n} 项`,
      warnAlert: (pct) => `上下文已用 ${pct}%，注意控制后续工具输出长度。`,
      dangerAlert: (pct) => `上下文已用 ${pct}%，可输入 /compact 压缩历史记录。`,
      catSys: '系统提示词',
      catUser: '用户消息',
      catTools: '工具输出',
      catAsst: '模型回复',
      catMsg: '运行时消息',
      noConsumers: '暂无新增占用记录',
      compactions: '压缩次数',
      totalInput: '累计未缓存输入',
      totalCache: '累计缓存读取',
      totalOutput: '累计输出',
      transcriptSize: '日志大小',
      copyId: '复制对话 ID',
      copied: '已复制对话 ID',
      resetDone: '已恢复默认设置',
      callsUnit: (n) => `${n} 次请求`,
      compactedTag: (v) => `压缩释放 ${v}`,
      secModels: '模型分布',
      modelsNote: (n) => `${n} 个模型`,
      rolePlanner: '规划',
      roleExecutor: '执行',
      latestTag: '当前模型',
      modelStatsLine: (hit, uncached, cached, out) =>
        `缓存命中 ${hit}% · 未缓存 ${uncached} · 缓存读 ${cached} · 输出 ${out}`,
      modelCostLine: (inUsd, caUsd, outUsd, hit) =>
        `输入 ${inUsd} · 缓存 ${caUsd} · 输出 ${outUsd} · 命中 ${hit}%`,
      modelRateTip: (p) =>
        `公开 API 单价（每百万 Token）：输入 $${p.input}，缓存读 $${p.cacheRead}，输出 $${p.output}${p.isFallback ? '（默认估算单价）' : ''}`,
      budget5h: '5 小时费用提醒',
      budgetToday: '今日费用提醒',
      budgetNone: '不限',
      win5h: '近 5 小时',
      winToday: '今日',
      win7d: '近 7 天',
      winAll: '全部',
      usageScope: (n) => `已扫描 ${n} 个本地对话`,
      usageEffTitle: 'API 估算费用',
      usageCostSplit: (inUsd, caUsd, outUsd) => `输入 ${inUsd} · 缓存 ${caUsd} · 输出 ${outUsd}`,
      usageScopeCounts: (calls, convs) => `${calls} 次请求 · ${convs} 个对话`,
      usageBudgetMeta: (used, budget) => `费用提醒 ${used} / ${budget}`,
      usageRolloff: (h, m, rate) => `${h} 小时 ${m} 分钟后释放最早 5 小时用量 · 近 1 小时 ${rate}`,
      usageRolloffEmpty: '近 5 小时无请求记录',
      usageDisclaimer: '按公开 API 单价估算，订阅额度内不另扣费。实际剩余以“额度”页为准。',
      ukpiUncached: '未缓存输入',
      ukpiCache: '缓存命中率',
      ukpiOut: '累计输出',
      ukpiInputSub: (usd) => `费用 ${usd}`,
      ukpiCacheSub: (read, saved) => `读 ${read} · 省 ${saved}`,
      ukpiOutSub: (usd) => `费用 ${usd}`,
      usageChart: '费用趋势',
      usageModels: '按模型分布',
      usageConvs: '高消耗对话',
      usageEmpty: '该时间范围内无记录',
      currentConvTag: '当前对话',
      switchConvHint: '点击切换到此对话',
      tlNoteSame: (n, peak) => `${n} 次请求 · 峰值 ${peak}`,
      tlNoteCompacted: (n, peak, cur) => `${n} 次请求 · 峰值 ${peak} · 当前 ${cur}`,
      tlAxisStep: (n) => `第 ${n} 次`,
      tlWarnLine: (v) => `警告线 ${v}`,
      secInspector: '上下文明细',
      inspNotice: '基础系统提示词未保存在本地日志中。下方显示用户消息、模型回复、思考过程、工具调用与输出，以及运行时消息。',
      inspFilterAll: '全部',
      inspFilterUser: '用户',
      inspFilterAssistant: '模型',
      inspFilterTool: '工具',
      inspFilterSystem: '运行时',
      inspKindUser: '用户',
      inspKindAssistant: '模型',
      inspKindTool: '工具',
      inspKindSystem: '运行时',
      inspKindCheckpoint: '压缩摘要',
      inspKindError: '错误',
      inspScopeActive: (n) => `当前窗口 ${n} 条`,
      inspScopeAll: (n) => `全部历史 ${n} 条`,
      inspOrderDesc: '最新 ↓',
      inspOrderAsc: '顺序 ↑',
      inspSearchPlaceholder: '搜索消息、文件路径或输出',
      inspEmpty: '没有匹配的记录',
      inspLoading: '正在加载全文...',
      inspHasUpdates: '有新记录，点击刷新',
      inspLoadMore: (rem) => `加载更多，剩余 ${rem} 条`,
      inspCopy: '复制',
      inspCopied: '已复制',
      copyFailed: '复制失败，请手动复制',
      inspSecContent: '正文',
      inspSecThinking: (chars) => `思考过程，${chars.toLocaleString()} 字符`,
      inspSecToolCalls: (n) => `工具参数，共 ${n} 项`,
      inspSecError: '错误信息',
      inspLoadFull: (total) => `展开全文，共 ${total.toLocaleString()} 字符`,
      inspCompactedTag: '已压缩',
      inspClickHint: '点击查看该步记录',
      inspSourceFull: '完整日志',
      inspSourceCompact: '精简日志',
      inspPinnedNote: '已置顶',
      inspBack: '返回',
      inspClose: '关闭',
      inspBaselineTitle: (tok, pct) => `系统提示词与内置工具定义 · ${tok} · ${pct}%`,
      inspBaselineDesc: '基础系统提示词和内置工具定义由客户端在请求时组装，不保存在本地日志中，这里只统计它们的 Token 数。下方显示已保存的对话记录。',
      inspClickCatHint: '点击查看明细',
      lblInitialUser: '初始用户消息',
      lblAsstReply: '模型回复',
      lblAsstTools: (n) => `模型回复，调用 ${n} 个工具`,
      lblUserMsg: (idx) => `用户消息 #${idx}`,
      lblToolOut: (idx) => `工具输出 #${idx}`,
      lblRuntimeMsg: (idx) => `运行时消息 #${idx}`,
      lblStepFallback: (idx) => `步骤 #${idx}`,
      lblInitialReq: '初始请求',
      lblTextResp: '文本回复',
      lblCompactionSummary: '压缩摘要',
      postCompactEstTip: '压缩后预估，发送下一条消息后更新为精确值',
    },
    en: {
      title: 'Top',
      tabOverview: 'Overview',
      tabQuota: 'Quota',
      tabContext: 'Context',
      tabLedger: 'Usage',
      ovQuota: 'Model quotas',
      ovCtx: 'Context window',
      ovBurn: 'Usage & cost',
      costEst: 'Est. cost',
      cacheSaved: (v) => `Cache saved ${v}`,
      jumpQuota: 'View all',
      jumpCtx: 'Inspect',
      jumpLedger: 'Details',
      quotaUnavailable: 'Quota unavailable. Open this panel inside Antigravity Desktop.',
      quotaRemaining: (p) => `${p}% remaining`,
      quotaUsed: (p) => `${p}% used`,
      quotaResetIn: (cd, clk) => `Resets in ${cd} · ${clk}`,
      quotaIdle: 'Full · Idle',
      paceFull: 'Full',
      paceSteady: 'Steady',
      paceFast: 'Fast burn',
      paceLow: 'Low',
      paceCritical: 'Critical',
      srcCore: 'Overview',
      srcCtx: 'Context',
      srcLedger: 'Usage',
      qPlanLabel: 'Subscription & quotas',
      qSyncAt: (t) => `Synced at ${t}`,
      qCredits: (p, f) => `Prompt Credits ${p} · Flow Credits ${f}`,
      qTimeBarLbl: 'Window time remaining',
      qModelsToggle: (n) => `${n} models in pool`,
      qCorr5h: (usd, calls) => `Last 5h est. ${usd}, ${calls} requests`,
      qCorr7d: (usd, calls) => `Last 7d est. ${usd}, ${calls} requests`,
      ovBurn5h: 'Last 5h',
      ovBurn7d: 'Last 7d',
      convsUnit: (n) => `${n} chats`,
      ovCtxWaiting: 'No messages in this chat yet.',
      ovSettings: 'Overview items & order',
      ovAllHidden: 'All overview items are hidden. Open Settings to show them again.',
      moveUp: 'Move up',
      moveDown: 'Move down',
      refreshBtn: 'Refresh',
      refreshed: 'Refreshed',
      statusActive: 'Chat active',
      statusIdle: 'Idle',
      orchBadge: 'Orchestrator',
      settingsBtn: 'Settings',
      customizeTitle: 'Settings',
      reset: 'Reset',
      limit: 'Context limit',
      autoLimit: 'Auto',
      lang: 'Language',
      warn: 'Warning threshold',
      danger: 'Critical threshold',
      emptyTitle: 'No context data yet',
      emptyDesc: 'Send a message or open an existing chat to inspect its context window.',
      warnState: 'Elevated',
      dangerState: 'Near limit',
      remaining: (v) => `${v} left`,
      nextTurn: (v) => `Next turn ~${v}`,
      kpiCache: 'Cache hit',
      kpiCacheSub: (v) => `${v} read`,
      kpiDelta: 'Last delta',
      kpiDeltaSub: (calls, tools) => `${calls} reqs · ${tools} tools`,
      kpiOutput: 'Last output',
      kpiOutputSub: (v) => `Total ${v}`,
      secBreakdown: 'Context breakdown',
      secTimeline: 'Context growth',
      secConsumers: 'Largest entries',
      secSession: 'Chat totals',
      toolsToggle: (n) => `Tool outputs, ${n} tools`,
      warnAlert: (pct) => `Context is at ${pct}%. Watch large tool outputs.`,
      dangerAlert: (pct) => `Context is at ${pct}%. Run /compact to free space.`,
      catSys: 'System prompt',
      catUser: 'User messages',
      catTools: 'Tool outputs',
      catAsst: 'Model replies',
      catMsg: 'Runtime events',
      noConsumers: 'No incremental entries yet',
      compactions: 'Compactions',
      totalInput: 'Uncached input',
      totalCache: 'Cache read',
      totalOutput: 'Total output',
      transcriptSize: 'Log size',
      copyId: 'Copy chat ID',
      copied: 'Chat ID copied',
      resetDone: 'Reset to defaults',
      callsUnit: (n) => `${n} requests`,
      compactedTag: (v) => `Freed ${v}`,
      secModels: 'Models',
      modelsNote: (n) => `${n} models`,
      rolePlanner: 'Planner',
      roleExecutor: 'Executor',
      latestTag: 'Latest',
      modelStatsLine: (hit, uncached, cached, out) =>
        `Cache ${hit}% · Uncached ${uncached} · Cached ${cached} · Out ${out}`,
      modelCostLine: (inUsd, caUsd, outUsd, hit) =>
        `In ${inUsd} · Cache ${caUsd} · Out ${outUsd} · Hit ${hit}%`,
      modelRateTip: (p) =>
        `Public API rates (per 1M tokens): Input $${p.input}, Cache read $${p.cacheRead}, Output $${p.output}${p.isFallback ? ' (default fallback rates)' : ''}`,
      budget5h: '5h cost alert',
      budgetToday: 'Daily cost alert',
      budgetNone: 'Off',
      win5h: 'Last 5h',
      winToday: 'Today',
      win7d: 'Last 7d',
      winAll: 'All time',
      usageScope: (n) => `${n} local chats`,
      usageEffTitle: 'Estimated API cost',
      usageCostSplit: (inUsd, caUsd, outUsd) => `Input ${inUsd} · Cache ${caUsd} · Output ${outUsd}`,
      usageScopeCounts: (calls, convs) => `${calls} requests · ${convs} chats`,
      usageBudgetMeta: (used, budget) => `Alert ${used} / ${budget}`,
      usageRolloff: (h, m, rate) => `Oldest 5h usage clears in ${h}h ${m}m · Last 1h ${rate}`,
      usageRolloffEmpty: 'No requests in the last 5 hours',
      usageDisclaimer: 'Estimated from public API pricing. Subscription limits are shown in Quota.',
      ukpiUncached: 'Uncached input',
      ukpiCache: 'Cache hit',
      ukpiOut: 'Total output',
      ukpiInputSub: (usd) => `Cost ${usd}`,
      ukpiCacheSub: (read, saved) => `${read} read · saved ${saved}`,
      ukpiOutSub: (usd) => `Cost ${usd}`,
      usageChart: 'Cost over time',
      usageModels: 'Usage by model',
      usageConvs: 'Top chats',
      usageEmpty: 'No activity in this range',
      currentConvTag: 'Current',
      switchConvHint: 'Click to switch to this chat',
      tlNoteSame: (n, peak) => `${n} requests · Peak ${peak}`,
      tlNoteCompacted: (n, peak, cur) => `${n} requests · Peak ${peak} · Now ${cur}`,
      tlAxisStep: (n) => `Req #${n}`,
      tlWarnLine: (v) => `Warn ${v}`,
      secInspector: 'Context inspector',
      inspNotice: 'Base system prompts are not stored in local logs. Below are user messages, model replies, thinking, tool calls/outputs, and runtime events.',
      inspFilterAll: 'All',
      inspFilterUser: 'User',
      inspFilterAssistant: 'Model',
      inspFilterTool: 'Tool',
      inspFilterSystem: 'Runtime',
      inspKindUser: 'User',
      inspKindAssistant: 'Model',
      inspKindTool: 'Tool',
      inspKindSystem: 'Runtime',
      inspKindCheckpoint: 'Compaction',
      inspKindError: 'Error',
      inspScopeActive: (n) => `Active · ${n}`,
      inspScopeAll: (n) => `All · ${n}`,
      inspOrderDesc: 'Newest ↓',
      inspOrderAsc: 'Oldest ↑',
      inspSearchPlaceholder: 'Search prompts, files, outputs',
      inspEmpty: 'No matching entries',
      inspLoading: 'Loading full text...',
      inspHasUpdates: 'New entries available · Refresh',
      inspLoadMore: (rem) => `Load more, ${rem} left`,
      inspCopy: 'Copy',
      inspCopied: 'Copied',
      copyFailed: 'Copy failed',
      inspSecContent: 'Body',
      inspSecThinking: (chars) => `Thinking, ${chars.toLocaleString()} chars`,
      inspSecToolCalls: (n) => `Tool arguments, ${n} calls`,
      inspSecError: 'Error',
      inspLoadFull: (total) => `Load full text, ${total.toLocaleString()} chars`,
      inspCompactedTag: 'Compacted',
      inspClickHint: 'Click to inspect entry',
      inspSourceFull: 'Full log',
      inspSourceCompact: 'Compact log',
      inspPinnedNote: 'Pinned',
      inspBack: 'Back',
      inspClose: 'Close',
      inspBaselineTitle: (tok, pct) => `System prompt & tool schemas · ${tok} · ${pct}%`,
      inspBaselineDesc: 'Base system prompts and built-in tool schemas are assembled at request time and not saved in local logs, so only their token size is shown. Saved chat entries are listed below.',
      inspClickCatHint: 'Click to inspect',
      lblInitialUser: 'Initial user message',
      lblAsstReply: 'Model reply',
      lblAsstTools: (n) => `Model reply, ${n} tool calls`,
      lblUserMsg: (idx) => `User message #${idx}`,
      lblToolOut: (idx) => `Tool output #${idx}`,
      lblRuntimeMsg: (idx) => `Runtime event #${idx}`,
      lblStepFallback: (idx) => `Step #${idx}`,
      lblInitialReq: 'Initial request',
      lblTextResp: 'Text response',
      lblCompactionSummary: 'Compaction summary',
      postCompactEstTip: 'Post-compaction estimate; updates to exact count on next message',
    },
  };

  function formatAnalyzedLabel(item, t) {
    if (!item) return '';
    if (item.label) return item.label;
    const idx = Number.isFinite(item.stepIndex) ? item.stepIndex : 0;
    switch (item.labelKey) {
      case 'initial_user': return t.lblInitialUser;
      case 'assistant_reply': return t.lblAsstReply;
      case 'assistant_tools': return t.lblAsstTools(item.labelCount || 0);
      case 'user_msg': return t.lblUserMsg(idx);
      case 'tool_output': return t.lblToolOut(idx);
      case 'runtime_msg': return t.lblRuntimeMsg(idx);
      case 'step_fallback': return t.lblStepFallback(idx);
      case 'initial_request': return t.lblInitialReq;
      case 'text_response': return t.lblTextResp;
      case 'compaction_summary': return t.lblCompactionSummary;
      default: return item.stepIndex !== undefined ? t.lblStepFallback(idx) : '';
    }
  }

  const state = {
    conv: '',
    etag: '',
    assetVersion: '',
    data: null,
    usageData: null,
    quotaData: null,
    lastUsageFetchAt: 0,
    lastQuotaFetchAt: 0,
    tab: 'overview',
    usageWindow: '5h',
    expandedPools: new Set(),
    serverDesign: {},
    userPrefs: loadPrefs(),
    toolsOpen: false,
    drawerOpen: false,
    pollTimer: null,
    inspector: {
      open: false,
      baselineFocused: false,
      kind: 'all',
      scope: 'auto',
      q: '',
      order: 'desc',
      pageSize: 40,
      data: null,
      etag: '',
      loading: false,
      hasUpdates: false,
      expandedRowId: null,
      flashRowId: null,
      lastFocusedEl: null,
      detailCache: new Map(),
    },
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY) || localStorage.getItem('cw_prefs_v1');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      if (parsed.v !== 2) {
        const { overviewOrder: _o, overviewVisible: _v, ...rest } = parsed;
        return { ...rest, v: 2 };
      }
      return parsed;
    } catch {
      return {};
    }
  }

  function savePrefs() {
    try {
      state.userPrefs.v = 2;
      localStorage.setItem(PREFS_KEY, JSON.stringify(state.userPrefs));
    } catch {
      // Ignore storage errors inside restricted iframes.
    }
  }

  const ALL_OVERVIEW_CARDS = [
    'quota',
    'context',
    'burn',
    'ctx_timeline',
    'ctx_models',
    'ctx_consumers',
    'ledger_chart',
    'ledger_models',
    'ledger_convs',
  ];

  const DEFAULT_OVERVIEW_VISIBLE = {
    quota: true,
    context: true,
    burn: true,
    ctx_timeline: true,
    ctx_models: false,
    ctx_consumers: false,
    ledger_chart: false,
    ledger_models: false,
    ledger_convs: false,
  };

  function normalizeOverviewPrefs(cfg) {
    const rawOrder = Array.isArray(cfg.overviewOrder) ? cfg.overviewOrder : [];
    const order = [];
    for (const id of rawOrder) {
      if (ALL_OVERVIEW_CARDS.includes(id) && !order.includes(id)) order.push(id);
    }
    for (const id of ALL_OVERVIEW_CARDS) {
      if (!order.includes(id)) order.push(id);
    }
    const visible = {
      ...DEFAULT_OVERVIEW_VISIBLE,
      ...(cfg.overviewVisible || {}),
    };
    return { order, visible };
  }

  function effectiveConfig() {
    const serverVis = state.serverDesign.overviewVisible || {};
    const userVis = state.userPrefs.overviewVisible || {};
    return {
      contextLimit: 'auto',
      warnPct: 70,
      dangerPct: 85,
      lang: 'zh',
      budget5hUsd: 0,
      budgetTodayUsd: 0,
      overviewOrder: ALL_OVERVIEW_CARDS,
      ...state.serverDesign,
      ...state.userPrefs,
      overviewVisible: {
        ...DEFAULT_OVERVIEW_VISIBLE,
        ...serverVis,
        ...userVis,
      },
    };
  }

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmtTokens(n) {
    const v = Number(n) || 0;
    const abs = Math.abs(v);
    if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, '')}M`;
    if (abs >= 10_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    if (abs >= 1_000) return `${(v / 1_000).toFixed(2).replace(/\.?0+$/, '')}K`;
    return String(Math.round(v));
  }

  function fmtExact(n) {
    return Math.round(Number(n) || 0).toLocaleString();
  }

  function fmtUsd(usd) {
    const v = Number(usd) || 0;
    if (v >= 100) return `$${v.toFixed(1)}`;
    if (v >= 0.01) return `$${v.toFixed(2)}`;
    if (v > 0) return `$${v.toFixed(3)}`;
    return '$0.00';
  }

  function fmtBytes(b) {
    const v = Number(b) || 0;
    if (v >= 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB`;
    if (v >= 1024) return `${(v / 1024).toFixed(1)} KB`;
    return `${v} B`;
  }

  function fmtTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function fmtCountdown(iso, lang) {
    if (!iso) return '—';
    const ms = Date.parse(iso) - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return lang === 'en' ? 'now' : '即将重置';
    const totalMin = Math.ceil(ms / 60000);
    if (totalMin < 1) return '<1m';
    const d = Math.floor(totalMin / (24 * 60));
    const h = Math.floor((totalMin % (24 * 60)) / 60);
    const m = totalMin % 60;
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  function fmtClockShort(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (sameDay) return hm;
    return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
  }

  // Sync light/dark theme from Antigravity host CSS variables.
  function syncScheme() {
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;color:var(--background, #f7f7f8)';
    document.documentElement.appendChild(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    const nums = (c.match(/[\d.]+/g) || []).map(Number);
    if (nums.length < 3) return;
    const scale = c.startsWith('color(') ? 1 : 255;
    const [r, g, b] = nums.slice(0, 3).map((v) => v / scale);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const theme = lum < 0.5 ? 'dark' : 'light';
    if (document.documentElement.dataset.theme !== theme) {
      document.documentElement.dataset.theme = theme;
    }
  }
  syncScheme();
  new MutationObserver(syncScheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style'],
  });

  function syncControls(cfg) {
    const t = I18N[cfg.lang] || I18N.zh;
    document.documentElement.lang = cfg.lang === 'en' ? 'en' : 'zh-CN';
    $('ui-title').textContent = t.title;
    $('btn-refresh').title = t.refreshBtn;
    $('btn-refresh').setAttribute('aria-label', t.refreshBtn);
    $('orch-badge').textContent = t.orchBadge;
    $('drawer-title').textContent = t.customizeTitle;
    $('btn-customize').title = t.settingsBtn;
    $('btn-customize').setAttribute('aria-label', t.settingsBtn);
    $('btn-reset').textContent = t.reset;
    $('lbl-limit').textContent = t.limit;
    $('sel-limit').options[0].textContent = t.autoLimit;
    $('lbl-lang').textContent = t.lang;
    $('lbl-warn').textContent = t.warn;
    $('lbl-danger').textContent = t.danger;
    $('empty-title').textContent = t.emptyTitle;
    $('empty-desc').textContent = t.emptyDesc;

    document.querySelectorAll('.seg-btn[data-lang]').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === cfg.lang);
    });

    $('sel-limit').value = String(cfg.contextLimit || 'auto');
    $('rng-warn').value = String(cfg.warnPct);
    $('val-warn').textContent = `${cfg.warnPct}%`;
    $('rng-danger').value = String(cfg.dangerPct);
    $('val-danger').textContent = `${cfg.dangerPct}%`;

    $('tab-btn-context').querySelector('#lbl-tab-context').textContent = t.tabContext;
    $('lbl-tab-overview').textContent = t.tabOverview;
    $('lbl-tab-quota').textContent = t.tabQuota;
    $('lbl-tab-usage').textContent = t.tabLedger;
    $('lbl-ov-quota').textContent = t.ovQuota;
    $('lbl-ov-ctx').textContent = t.ovCtx;
    $('lbl-ov-burn').textContent = t.ovBurn;
    $('btn-jump-quota').textContent = t.jumpQuota;
    $('btn-jump-ctx').textContent = t.jumpCtx;
    $('btn-jump-ledger').textContent = t.jumpLedger;
    $('lbl-q-plan').textContent = t.qPlanLabel;
    $('lbl-budget-5h').textContent = t.budget5h;
    $('lbl-budget-today').textContent = t.budgetToday;
    $('sel-budget-5h').options[0].textContent = t.budgetNone;
    $('sel-budget-today').options[0].textContent = t.budgetNone;
    $('sel-budget-5h').value = String(cfg.budget5hUsd ?? 0);
    $('sel-budget-today').value = String(cfg.budgetTodayUsd ?? 0);

    $('lbl-ov-settings').textContent = t.ovSettings;
    renderOverviewOrderControl(cfg, t);

    document.querySelectorAll('.nav-tab[data-tab]').forEach((b) => {
      const on = b.dataset.tab === state.tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    const winMap = { '5h': t.win5h, today: t.winToday, '7d': t.win7d, all: t.winAll };
    document.querySelectorAll('#usage-windows .seg-btn[data-win]').forEach((b) => {
      b.textContent = winMap[b.dataset.win] || b.dataset.win;
      b.classList.toggle('active', b.dataset.win === state.usageWindow);
    });
  }

  function renderOverviewOrderControl(cfg, t) {
    const listEl = $('ov-order-list');
    if (!listEl) return;
    const { order, visible } = normalizeOverviewPrefs(cfg);
    const metaMap = {
      quota: { label: t.ovQuota, src: t.srcCore },
      context: { label: t.ovCtx, src: t.srcCore },
      burn: { label: t.ovBurn, src: t.srcCore },
      ctx_timeline: { label: t.secTimeline, src: t.srcCtx },
      ctx_models: { label: t.secModels, src: t.srcCtx },
      ctx_consumers: { label: t.secConsumers, src: t.srcCtx },
      ledger_chart: { label: t.usageChart, src: t.srcLedger },
      ledger_models: { label: t.usageModels, src: t.srcLedger },
      ledger_convs: { label: t.usageConvs, src: t.srcLedger },
    };
    listEl.innerHTML = order
      .map((id, idx) => {
        const checked = visible[id] !== false;
        const m = metaMap[id] || { label: id, src: '' };
        return `
          <div class="order-row ${checked ? '' : 'off'}">
            <label class="order-row-left">
              <input type="checkbox" class="ov-vis-chk" data-card="${esc(id)}" ${checked ? 'checked' : ''}>
              <span class="order-src">${esc(m.src)}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.label)}</span>
            </label>
            <div class="order-btns">
              <button type="button" class="order-btn ov-move-btn" data-card="${esc(id)}" data-dir="-1" title="${esc(t.moveUp)}" aria-label="${esc(t.moveUp)}" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="order-btn ov-move-btn" data-card="${esc(id)}" data-dir="1" title="${esc(t.moveDown)}" aria-label="${esc(t.moveDown)}" ${idx === order.length - 1 ? 'disabled' : ''}>↓</button>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('.ov-vis-chk').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const id = chk.dataset.card;
        const cur = normalizeOverviewPrefs(effectiveConfig()).visible;
        state.userPrefs.overviewVisible = { ...cur, [id]: e.target.checked };
        savePrefs();
        render();
      });
    });

    listEl.querySelectorAll('.ov-move-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.card;
        const dir = Number(btn.dataset.dir);
        const curOrder = [...normalizeOverviewPrefs(effectiveConfig()).order];
        const idx = curOrder.indexOf(id);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= curOrder.length) return;
        [curOrder[idx], curOrder[target]] = [curOrder[target], curOrder[idx]];
        state.userPrefs.overviewOrder = curOrder;
        savePrefs();
        render();
      });
    });
  }

  const MODEL_COLORS = ['var(--cw-m0)', 'var(--cw-m1)', 'var(--cw-m2)', 'var(--cw-m3)'];
  const modelColor = (idx) => MODEL_COLORS[(Number(idx) || 0) % MODEL_COLORS.length];

  function roleLabel(role, t) {
    if (role === 'planner') return t.rolePlanner;
    if (role === 'executor') return t.roleExecutor;
    return role;
  }

  function measureSvgWidth(svg) {
    const parentW = svg.parentElement?.clientWidth || 0;
    const contentW = ($('content')?.clientWidth || 380) - 16;
    return Math.max(220, Math.round(parentW > 40 ? parentW : contentW));
  }

  function renderTimeline(timeline, limit, warnPct, models, t) {
    const svg = $('timeline-svg');
    const axis = $('timeline-axis');
    const tooltip = $('chart-tooltip');
    const legend = $('tl-legend');
    const noteEl = $('timeline-note');
    tooltip.classList.add('hidden');

    if (models.length > 1) {
      legend.classList.remove('hidden');
      legend.innerHTML = models
        .map((m) => `<span class="tl-legend-item"><span class="model-dot" style="background:${modelColor(m.index)}"></span><span>${esc(m.display)}</span></span>`)
        .join('');
    } else {
      legend.classList.add('hidden');
      legend.innerHTML = '';
    }

    if (!timeline.length) {
      svg.innerHTML = '';
      if (axis) axis.innerHTML = '';
      if (noteEl) noteEl.textContent = '';
      return;
    }

    const W = measureSvgWidth(svg);
    const H = 108;
    const padL = 8;
    const padR = 8;
    const padT = 16;
    const padB = 8;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    let maxPoint = 1;
    let peakIdx = 0;
    for (let i = 0; i < timeline.length; i++) {
      if (timeline[i].promptTokens > maxPoint) {
        maxPoint = timeline[i].promptTokens;
        peakIdx = i;
      }
    }
    const latestPtObj = timeline[timeline.length - 1];
    const latestPoint = latestPtObj?.promptTokens ?? maxPoint;
    const reqCount = timeline.filter((p) => !p.estimated).length || timeline.length;
    const curLabel = `${latestPtObj?.estimated ? '~' : ''}${fmtTokens(latestPoint)}`;
    if (noteEl) {
      noteEl.textContent =
        latestPoint < maxPoint * 0.98
          ? t.tlNoteCompacted(reqCount, fmtTokens(maxPoint), curLabel)
          : t.tlNoteSame(reqCount, fmtTokens(maxPoint));
    }

    const warnLineVal = Math.round((limit * warnPct) / 100);
    const yMax = Math.max(maxPoint * 1.15, warnLineVal <= maxPoint * 1.35 ? warnLineVal * 1.12 : 0, 1000);

    const xOf = (i) =>
      timeline.length === 1 ? padL + plotW / 2 : padL + (i / (timeline.length - 1)) * plotW;
    const yOf = (val) => padT + plotH - Math.min(1, Math.max(0, val / yMax)) * plotH;

    const coords = timeline.map((p, i) => ({ x: xOf(i), y: yOf(p.promptTokens), p }));
    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

    let warnSvg = '';
    if (warnLineVal <= yMax) {
      const wy = yOf(warnLineVal);
      const wyStr = wy.toFixed(1);
      const lblY = Math.max(10, wy - 4).toFixed(1);
      warnSvg =
        `<line x1="${padL}" y1="${wyStr}" x2="${W - padR}" y2="${wyStr}" stroke="var(--cw-warn)" stroke-width="1" stroke-dasharray="3 3" opacity="0.65"/>` +
        `<text x="${W - padR}" y="${lblY}" text-anchor="end" fill="var(--cw-warn)" font-size="10" font-weight="500" opacity="0.88">${esc(t.tlWarnLine(fmtTokens(warnLineVal)))}</text>`;
    }

    const dense = timeline.length > 24;
    const landmarkDots = coords
      .map((c, i) => {
        const isLast = i === coords.length - 1;
        const isPeak = i === peakIdx && coords.length > 1;
        const isSwitch = i > 0 && c.p.model !== coords[i - 1].p.model;
        if (dense && !c.p.compacted && !isLast && !isPeak && !isSwitch) return '';
        const fill = c.p.compacted ? 'var(--cw-ok)' : modelColor(c.p.modelIndex);
        const r = c.p.compacted ? 3.5 : 2.5;
        return `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="var(--cw-bg)" stroke-width="1.2" pointer-events="none"/>`;
      })
      .join('');

    const sliceHitSvg = coords
      .map((c, i) => {
        const left = i === 0 ? padL : (coords[i - 1].x + c.x) / 2;
        const right = i === coords.length - 1 ? W - padR : (c.x + coords[i + 1].x) / 2;
        const w = Math.max(4, right - left);
        return `<rect class="tl-hit" data-idx="${i}" x="${left.toFixed(1)}" y="${padT}" width="${w.toFixed(1)}" height="${plotH}" fill="transparent" style="cursor:pointer"/>`;
      })
      .join('');

    svg.innerHTML = `
      <defs>
        <linearGradient id="cw-area-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--cw-fg)" stop-opacity="0.11"/>
          <stop offset="100%" stop-color="var(--cw-fg)" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--cw-border)" stroke-width="1"/>
      ${warnSvg}
      <path d="${areaPath}" fill="url(#cw-area-grad)"/>
      <path d="${linePath}" fill="none" stroke="var(--cw-ink-bar-strong)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
      ${landmarkDots}
      <line id="tl-crosshair" class="tl-hover-line hidden" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}"/>
      <circle id="tl-active-dot" class="tl-hover-dot hidden" cx="0" cy="0" r="3.6" fill="var(--cw-fg)" stroke="var(--cw-bg)" stroke-width="1.4"/>
      ${sliceHitSvg}
    `;

    if (axis) {
      const n = timeline.length;
      const mid = n >= 10 ? Math.ceil(n / 2) : 0;
      const lastAxisLabel = latestPtObj?.estimated ? t.inspKindCheckpoint : t.tlAxisStep(n);
      axis.innerHTML = [
        `<span>${esc(t.tlAxisStep(1))}</span>`,
        mid ? `<span>${esc(t.tlAxisStep(mid))}</span>` : '',
        n > 1 ? `<span>${esc(lastAxisLabel)}</span>` : '',
      ].filter(Boolean).join('');
    }

    const crosshair = svg.querySelector('#tl-crosshair');
    const activeDot = svg.querySelector('#tl-active-dot');

    svg.querySelectorAll('.tl-hit').forEach((hit) => {
      hit.addEventListener('pointerenter', () => {
        const idx = Number(hit.dataset.idx);
        const c = coords[idx];
        const pt = c?.p;
        if (!pt) return;
        if (crosshair) {
          crosshair.setAttribute('x1', c.x.toFixed(1));
          crosshair.setAttribute('x2', c.x.toFixed(1));
          crosshair.classList.remove('hidden');
        }
        if (activeDot) {
          activeDot.setAttribute('cx', c.x.toFixed(1));
          activeDot.setAttribute('cy', c.y.toFixed(1));
          activeDot.setAttribute('fill', pt.compacted ? 'var(--cw-ok)' : modelColor(pt.modelIndex));
          activeDot.classList.remove('hidden');
        }
        const deltaStr = pt.delta >= 0 ? `+${fmtTokens(pt.delta)}` : `-${fmtTokens(Math.abs(pt.delta))}`;
        const compactHtml = pt.compacted
          ? `<div style="color:var(--cw-ok);font-weight:600">${esc(t.compactedTag(fmtTokens(pt.savedTokens)))}</div>`
          : '';
        const modelHtml = pt.modelDisplay
          ? `<div style="color:var(--cw-fg-2);font-weight:500">${esc(pt.modelDisplay)}</div>`
          : '';
        const ptTitle = pt.estimated
          ? `${t.lblCompactionSummary} · ~${fmtTokens(pt.promptTokens)} (${deltaStr})`
          : `#${pt.callIndex} · ${fmtTokens(pt.promptTokens)} (${deltaStr})`;
        tooltip.innerHTML = `
          <div style="font-weight:600">${esc(ptTitle)}</div>
          ${modelHtml}
          <div style="color:var(--cw-fg-muted)">${esc(formatAnalyzedLabel(pt, t))}</div>
          ${compactHtml}
          <div style="color:var(--cw-fg-muted);font-size:10px;margin-top:2px">${esc(t.inspClickHint)}</div>
        `;
        tooltip.classList.toggle('left', c.x > W * 0.52);
        tooltip.classList.remove('hidden');
      });
      hit.addEventListener('pointerleave', () => {
        tooltip.classList.add('hidden');
        crosshair?.classList.add('hidden');
        activeDot?.classList.add('hidden');
      });
      hit.addEventListener('click', () => {
        const pt = timeline[Number(hit.dataset.idx)];
        if (pt && Number.isFinite(pt.stepIndex)) inspectStep(pt.stepIndex);
      });
    });
  }

  function renderUsageChart(buckets, t) {
    const svg = $('usage-svg');
    const axis = $('usage-axis');
    const tooltip = $('usage-tooltip');
    tooltip.classList.add('hidden');
    if (!buckets || !buckets.length) {
      svg.innerHTML = '';
      if (axis) axis.innerHTML = '';
      return;
    }

    const W = measureSvgWidth(svg);
    const H = 108;
    const padL = 6;
    const padR = 6;
    const padT = 10;
    const padB = 6;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const maxVal = Math.max(...buckets.map((b) => b.costUsd || 0), 0.0001);
    const slotW = plotW / buckets.length;
    const barW = Math.max(4, Math.min(22, slotW * 0.58));

    const yBottom = padT + plotH;
    const barsSvg = buckets
      .map((b, i) => {
        const total = b.costUsd || 0;
        const hTotal = total > 0 ? Math.max(2, (total / maxVal) * plotH) : 0;
        const x = padL + i * slotW + (slotW - barW) / 2;
        const y = yBottom - hTotal;
        let barEl = '';
        if (hTotal > 0) {
          const r = Math.min(3, barW / 2, hTotal);
          const d = `M${x.toFixed(1)},${yBottom.toFixed(1)} L${x.toFixed(1)},${(y + r).toFixed(1)} Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} L${(x + barW - r).toFixed(1)},${y.toFixed(1)} Q${(x + barW).toFixed(1)},${y.toFixed(1)} ${(x + barW).toFixed(1)},${(y + r).toFixed(1)} L${(x + barW).toFixed(1)},${yBottom.toFixed(1)} Z`;
          barEl = `<path class="u-bar" d="${d}"/>`;
        }
        return `
          <g class="u-bar-group">
            ${barEl}
            <rect class="u-bar-hit" data-idx="${i}" x="${(padL + i * slotW).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent" style="cursor:pointer"/>
          </g>
        `;
      })
      .join('');

    svg.innerHTML = `
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--cw-border)" stroke-width="1"/>
      <g class="usage-svg-bars">${barsSvg}</g>
    `;

    if (axis) {
      const firstLbl = buckets[0]?.label || '';
      const midIdx = Math.floor(buckets.length / 2);
      const midLbl = buckets.length > 2 ? buckets[midIdx]?.label || '' : '';
      const lastLbl = buckets.length > 1 ? buckets[buckets.length - 1]?.label || '' : '';
      axis.innerHTML = [
        `<span>${esc(firstLbl)}</span>`,
        midLbl ? `<span>${esc(midLbl)}</span>` : '',
        lastLbl ? `<span>${esc(lastLbl)}</span>` : '',
      ].filter(Boolean).join('');
    }

    svg.querySelectorAll('.u-bar-hit').forEach((hit) => {
      hit.addEventListener('pointerenter', () => {
        const idx = Number(hit.dataset.idx);
        const b = buckets[idx];
        if (!b) return;
        const barCenterX = padL + (idx + 0.5) * slotW;
        tooltip.innerHTML = `
          <div style="font-weight:600">${esc(b.label)} · ${esc(fmtUsd(b.costUsd))}</div>
          <div style="color:var(--cw-fg-muted)">${esc(t.usageCostSplit(fmtUsd(b.inputCostUsd), fmtUsd(b.cacheCostUsd), fmtUsd(b.outputCostUsd)))}</div>
          <div style="color:var(--cw-fg-muted)">${esc(t.callsUnit(b.calls))}</div>
        `;
        tooltip.classList.toggle('left', barCenterX > W * 0.52);
        tooltip.classList.remove('hidden');
      });
      hit.addEventListener('pointerleave', () => tooltip.classList.add('hidden'));
    });
  }

  function renderUsage() {
    const cfg = effectiveConfig();
    const t = I18N[cfg.lang] || I18N.zh;
    const u = state.usageData;

    if (state.tab !== 'ledger' && state.tab !== 'overview') return;
    if (!u || !u.windows) return;

    const win = u.windows[state.usageWindow] || u.windows['5h'];
    $('usage-scope').textContent = t.usageScope(u.conversationCount || 0);
    $('lbl-usage-eff').textContent = t.usageEffTitle;
    $('usage-eff-val').textContent = fmtUsd(win.costUsd || 0);
    $('usage-eff-inline').textContent = t.usageCostSplit(
      fmtUsd(win.inputCostUsd || 0),
      fmtUsd(win.cacheCostUsd || 0),
      fmtUsd(win.outputCostUsd || 0),
    );
    $('usage-total-pill').textContent = t.usageScopeCounts(win.calls || 0, win.conversations || 0);
    $('usage-disclaimer').textContent = t.usageDisclaimer;

    // Soft USD alert bar for 5h / today
    const budgetUsd = state.usageWindow === '5h'
      ? Number(cfg.budget5hUsd) || 0
      : state.usageWindow === 'today'
        ? Number(cfg.budgetTodayUsd) || 0
        : 0;
    const budgetWrap = $('usage-budget-wrap');
    if (budgetUsd > 0) {
      const cost = win.costUsd || 0;
      const pct = (cost / budgetUsd) * 100;
      const pctClamp = Math.min(100, Math.max(0, pct));
      const fill = $('usage-budget-fill');
      fill.style.width = `${pctClamp.toFixed(1)}%`;
      fill.style.background = pct >= 90 ? 'var(--cw-danger)' : pct >= 70 ? 'var(--cw-warn)' : 'var(--cw-ink-bar)';
      $('usage-budget-text').textContent = t.usageBudgetMeta(fmtUsd(cost), fmtUsd(budgetUsd));
      $('usage-budget-pct').textContent = `${Math.round(pct)}%`;
      budgetWrap.classList.remove('hidden');
    } else {
      budgetWrap.classList.add('hidden');
    }

    // 5h roll-off countdown
    const rolloffEl = $('usage-rolloff');
    if (state.usageWindow === '5h') {
      rolloffEl.classList.remove('hidden');
      if (win.nextRollOffAt) {
        const diffMs = Math.max(0, Date.parse(win.nextRollOffAt) - Date.now());
        const mins = Math.ceil(diffMs / 60000);
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        rolloffEl.textContent = t.usageRolloff(h, m, fmtUsd(win.last1hCostUsd || 0));
      } else {
        rolloffEl.textContent = t.usageRolloffEmpty;
      }
    } else {
      rolloffEl.classList.add('hidden');
    }

    // 3-column borderless stat strip
    $('lbl-ukpi-uncached').textContent = t.ukpiUncached;
    $('u-kpi-uncached').textContent = fmtTokens(win.uncachedInput);
    $('u-kpi-uncached-sub').textContent = t.ukpiInputSub(fmtUsd(win.inputCostUsd || 0));

    $('lbl-ukpi-cache').textContent = t.ukpiCache;
    $('u-kpi-cache').textContent = `${Math.round((win.cacheHitRate || 0) * 100)}%`;
    $('u-kpi-cache-sub').textContent = t.ukpiCacheSub(fmtTokens(win.cacheRead), fmtUsd(win.cacheSavedUsd || 0));

    $('lbl-ukpi-out').textContent = t.ukpiOut;
    $('u-kpi-out').textContent = fmtTokens(win.output);
    $('u-kpi-out-sub').textContent = t.ukpiOutSub(fmtUsd(win.outputCostUsd || 0));

    const winMap = { '5h': t.win5h, today: t.winToday, '7d': t.win7d, all: t.winAll };
    const winTag = state.tab === 'overview' ? `${winMap[state.usageWindow] || state.usageWindow} · ` : '';

    // Chart
    $('lbl-usage-chart').textContent = t.usageChart;
    $('usage-chart-note').textContent = `${winTag}${t.callsUnit(win.calls || 0)}`;
    renderUsageChart(win.buckets || [], t);

    // By model
    $('lbl-usage-models').textContent = t.usageModels;
    const mList = win.byModel || [];
    $('usage-models-note').textContent = mList.length ? `${winTag}${mList.length}` : (state.tab === 'overview' ? (winMap[state.usageWindow] || '') : '');
    if (!mList.length) {
      $('usage-models-list').innerHTML = `<div class="sec-note">${esc(t.usageEmpty)}</div>`;
    } else {
      const maxM = Math.max(...mList.map((m) => m.costUsd || 0), 0.0001);
      $('usage-models-list').innerHTML = mList
        .map((m, idx) => {
          const score = maxM > 0 ? (m.costUsd || 0) / maxM : 0;
          const w = Math.max(4, Math.round(score * 100));
          const hitPct = Math.round((m.cacheHitRate || 0) * 100);
          const rateTip = m.pricing ? t.modelRateTip(m.pricing) : '';
          return `
            <div class="model-row" title="${esc(rateTip)}">
              <div class="model-row-head">
                <div class="model-row-left">
                  <span class="model-dot" style="background:${modelColor(idx)}"></span>
                  <span class="model-row-name">${esc(m.display)}</span>
                </div>
                <span class="model-row-calls">${esc(fmtUsd(m.costUsd))} · ${esc(t.callsUnit(m.calls))}</span>
              </div>
              <div class="micro-track"><div class="micro-fill" style="width:${w}%;background:${modelColor(idx)}"></div></div>
              <div class="model-row-stats">
                <span>${esc(t.modelCostLine(fmtUsd(m.inputCostUsd || 0), fmtUsd(m.cacheCostUsd || 0), fmtUsd(m.outputCostUsd || 0), hitPct))}</span>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Top conversations
    $('lbl-usage-convs').textContent = t.usageConvs;
    const cList = win.topConversations || [];
    $('usage-convs-note').textContent = cList.length ? `${winTag}Top ${cList.length}` : (state.tab === 'overview' ? (winMap[state.usageWindow] || '') : '');
    if (!cList.length) {
      $('usage-convs-list').innerHTML = `<div class="sec-note">${esc(t.usageEmpty)}</div>`;
    } else {
      $('usage-convs-list').innerHTML = cList
        .map((c) => {
          const curTag = c.isCurrent ? `<span class="model-latest">${esc(t.currentConvTag)}</span>` : '';
          return `
            <button type="button" class="conv-row" data-conv="${esc(c.id)}" title="${esc(c.title)} · ${esc(t.switchConvHint)}">
              <div class="conv-row-top">
                <span class="conv-row-title">${esc(c.title)}</span>
                <span class="conv-row-val">${esc(fmtUsd(c.costUsd))} ›</span>
              </div>
              <div class="conv-row-meta">
                ${curTag}
                <span>${esc(t.callsUnit(c.calls))}</span>
                <span>·</span>
                <span>${esc(c.models.join(' / '))}</span>
              </div>
            </button>
          `;
        })
        .join('');

      $('usage-convs-list').querySelectorAll('.conv-row[data-conv]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.conv;
          if (!id) return;
          if (window.sidecar?.ui?.toggleConversation) {
            window.sidecar.ui.toggleConversation(id);
            return;
          }
          try {
            await navigator.clipboard.writeText(id);
            showToast(t.copied);
          } catch {
            showToast(id);
          }
        });
      });
    }
  }

  function paceLabel(pace, t) {
    if (pace === 'full') return t.paceFull;
    if (pace === 'critical') return t.paceCritical;
    if (pace === 'fast') return t.paceFast;
    if (pace === 'low') return t.paceLow;
    return t.paceSteady;
  }

  function quotaFillClass(remFrac) {
    if (remFrac <= 0.15) return 'danger';
    if (remFrac <= 0.35) return 'warn';
    return '';
  }

  function renderBucketLane(bucket, cfg, t, showPace = false) {
    const remPct = Math.round((bucket.remainingFraction ?? 0) * 100);
    const tickHtml = bucket.timeRemainingFraction !== null
      ? `<div class="cb-time-tick" style="left:${(bucket.timeRemainingFraction * 100).toFixed(1)}%" title="${esc(t.qTimeBarLbl)}"></div>`
      : '';
    let rightText = t.quotaIdle;
    if (bucket.resetTime) {
      const cd = fmtCountdown(bucket.resetTime, cfg.lang);
      const clk = fmtClockShort(bucket.resetTime);
      rightText = t.quotaResetIn(cd, clk);
    } else if ((bucket.remainingFraction ?? 1) < 0.999) {
      rightText = t.quotaUsed(Math.max(0, 100 - remPct));
    }
    const paceHtml = showPace
      ? `<span class="pace-pill ${esc(bucket.pace)}">${esc(paceLabel(bucket.pace, t))}</span>`
      : '';
    return `
      <div class="cb-lane">
        <div class="cb-lane-head">
          <div class="cb-lane-left">
            <span class="window-chip ${bucket.windowType === '7d' ? 'w7d' : ''}">${esc(bucket.windowType)}</span>
            ${paceHtml}
            <span>${esc(rightText)}</span>
          </div>
          <span class="cb-pct">${remPct}%</span>
        </div>
        <div class="cb-track">
          <div class="cb-fill ${quotaFillClass(bucket.remainingFraction)}" style="width:${remPct}%"></div>
          ${tickHtml}
        </div>
      </div>
    `;
  }

  function shortGroupTitle(name) {
    if (/gemini/i.test(name)) return 'Gemini';
    if (/claude/i.test(name) && /gpt/i.test(name)) return 'Claude & GPT';
    return name;
  }

  function renderQuotaRow(group, cfg, t) {
    const showPaceAlert = group.worstPace === 'fast' || group.worstPace === 'low' || group.worstPace === 'critical';
    const paceHtml = showPaceAlert
      ? `<span class="pace-pill ${esc(group.worstPace)}">${esc(paceLabel(group.worstPace, t))}</span>`
      : '';
    const cellsHtml = (group.buckets || []).slice(0, 2).map((b) => {
      const rem = b.remainingFraction ?? 0;
      const remPct = Math.round(rem * 100);
      const usedPct = Math.max(0, 100 - remPct);
      const cls = quotaFillClass(rem);
      const cdShort = b.resetTime
        ? fmtCountdown(b.resetTime, cfg.lang)
        : rem >= 0.999
          ? t.paceFull
          : t.quotaUsed(usedPct);
      const tip = b.resetTime
        ? `${group.name} (${b.windowType}): ${t.quotaRemaining(remPct)} · ${t.quotaResetIn(cdShort, fmtClockShort(b.resetTime))}`
        : `${group.name} (${b.windowType}): ${t.quotaRemaining(remPct)}`;
      return `
        <div class="q-win-cell" title="${esc(tip)}">
          <div class="q-win-head">
            <span class="q-win-left">
              <span class="q-win-tag">${esc(b.windowType)}</span>
              <span class="q-win-cd">${esc(cdShort)}</span>
            </span>
            <span class="q-win-pct ${cls}">${remPct}%</span>
          </div>
          <div class="q-track-slim">
            <div class="q-fill-slim ${cls}" style="width:${remPct}%"></div>
          </div>
        </div>
      `;
    }).join('');
    return `
      <div class="q-row">
        <div class="q-row-head">
          <span class="q-row-title" title="${esc(group.name)}">${esc(shortGroupTitle(group.name))}</span>
          ${paceHtml}
        </div>
        <div class="q-win-grid">${cellsHtml}</div>
      </div>
    `;
  }

  function localBurnForGroup(group, winKey, u) {
    if (!u || !u.windows) return null;
    const win = u.windows[winKey];
    if (!win) return null;
    const groupModelIds = new Set(
      (group.models || [])
        .map((m) => String(m?.modelId || '').toLowerCase())
        .filter(Boolean),
    );
    const matchFn = (m) => {
      const id = String(m.id || '').toLowerCase();
      if (group.familyKey === 'gemini') return id.startsWith('gemini-');
      if (group.familyKey === 'claude_gpt') return id.startsWith('claude-') || id.startsWith('gpt-');
      if (group.familyKey === 'claude') return id.startsWith('claude-');
      if (group.familyKey === 'gpt') return id.startsWith('gpt-');
      return id ? groupModelIds.has(id) : false;
    };
    const matched = (win.byModel || []).filter(matchFn);
    const tokens = matched.reduce((a, m) => a + (m.effectiveTokens || 0), 0);
    const calls = matched.reduce((a, m) => a + (m.calls || 0), 0);
    const costUsd = matched.reduce((a, m) => a + (m.costUsd || 0), 0);
    return { winKey, tokens, calls, costUsd };
  }

  const PINNABLE_IDS = [
    'ctx_timeline',
    'ctx_models',
    'ctx_consumers',
    'ledger_chart',
    'ledger_models',
    'ledger_convs',
  ];

  function syncCardLocations(cfg) {
    const pinnableMap = {
      ctx_timeline: { el: $('sec-timeline'), anchor: $('anchor-ctx_timeline'), kind: 'ctx' },
      ctx_models: { el: $('sec-models'), anchor: $('anchor-ctx_models'), kind: 'ctx' },
      ctx_consumers: { el: $('sec-consumers'), anchor: $('anchor-ctx_consumers'), kind: 'ctx' },
      ledger_chart: { el: $('usage-chart-card'), anchor: $('anchor-ledger_chart'), kind: 'ledger' },
      ledger_models: { el: $('usage-models-card'), anchor: $('anchor-ledger_models'), kind: 'ledger' },
      ledger_convs: { el: $('usage-convs-card'), anchor: $('anchor-ledger_convs'), kind: 'ledger' },
    };

    // Always restore pinnable detail cards to their home tabs first.
    for (const id of PINNABLE_IDS) {
      const item = pinnableMap[id];
      if (item?.el && item.anchor?.parentNode) {
        item.anchor.parentNode.insertBefore(item.el, item.anchor.nextSibling);
      }
    }

    if (state.tab !== 'overview') return;

    const ovContainer = $('view-overview');
    const coreMap = {
      quota: $('ov-quota-card'),
      context: $('ov-ctx-card'),
      burn: $('ov-burn-card'),
    };
    const { order, visible } = normalizeOverviewPrefs(cfg);
    const hasCtxData = Boolean(state.data?.hasData);
    let visibleCount = 0;

    for (const id of order) {
      if (coreMap[id]) {
        const el = coreMap[id];
        const show = visible[id] !== false;
        el.classList.toggle('hidden', !show);
        if (show) visibleCount += 1;
        ovContainer.appendChild(el);
        continue;
      }
      const p = pinnableMap[id];
      if (!p?.el || !visible[id]) continue;
      if (p.kind === 'ctx' && !hasCtxData) continue;
      p.el.classList.remove('hidden');
      ovContainer.appendChild(p.el);
      visibleCount += 1;
    }

    const t = I18N[cfg.lang] || I18N.zh;
    const emptyNotice = $('ov-all-hidden');
    if (emptyNotice) {
      emptyNotice.textContent = t.ovAllHidden;
      emptyNotice.classList.toggle('hidden', visibleCount > 0);
      ovContainer.appendChild(emptyNotice);
    }
  }

  function renderOverview() {
    const cfg = effectiveConfig();
    const t = I18N[cfg.lang] || I18N.zh;
    const q = state.quotaData;
    const d = state.data;
    const u = state.usageData;

    // Header plan label (quiet plain text)
    const planBadge = $('plan-badge');
    if (q?.available && q.planName) {
      planBadge.textContent = q.planName;
      planBadge.classList.remove('hidden');
    } else {
      planBadge.classList.add('hidden');
    }

    const groups = q?.groups || [];

    if (state.tab !== 'overview') return;

    // 1. Overview Quiet Dual-Window Quota Matrix
    if (!q || !q.available || !groups.length) {
      $('ov-quota-list').innerHTML = `<div class="sec-note">${esc(t.quotaUnavailable)}</div>`;
    } else {
      $('ov-quota-list').innerHTML = groups.map((g) => renderQuotaRow(g, cfg, t)).join('');
    }

    // 2. Merged Active Context + Breakdown
    if (!d || !d.hasData) {
      $('ov-ctx-body').innerHTML = `<div class="sec-note">${esc(t.ovCtxWaiting)}</div>`;
    } else {
      const limit = cfg.contextLimit === 'auto' ? d.modelLimit || 1_000_000 : Number(cfg.contextLimit) || d.modelLimit || 1_000_000;
      const used = d.current.promptTokens;
      const denom = Math.max(limit, used, 1);
      const pctRaw = limit > 0 ? (used / limit) * 100 : 0;
      const pctText = pctRaw < 1 && pctRaw > 0 ? pctRaw.toFixed(1) : Math.round(pctRaw);
      const warnPct = Number(cfg.warnPct) || 70;
      const dangerPct = Math.max(warnPct + 1, Number(cfg.dangerPct) || 85);
      const st = pctRaw >= dangerPct ? 'danger' : pctRaw >= warnPct ? 'warn' : '';
      const ld = d.current.lastDelta || 0;
      const ldStr = `${ld >= 0 ? '+' : '-'}${fmtTokens(Math.abs(ld))}`;
      const rightPctHtml = st
        ? `<span class="status-pill ${st}">${pctText}% · ${esc(st === 'danger' ? t.dangerState : t.warnState)}</span>`
        : `<span class="ov-ctx-pct">${pctText}%</span>`;

      const cats = buildBreakdownCats(d.breakdown, t);
      const totalB = cats.reduce((a, c) => a + c.val, 0) || 1;
      const segsHtml = renderBreakdownSegs(cats, denom, 'ov-ctx-seg', t);
      const legendHtml = renderBreakdownLegend(cats, totalB, t);

      const usedPrefix = d.current.isEstimated ? '~' : '';
      const usedTitle = d.current.isEstimated
        ? `${fmtExact(used)} tokens · ${t.postCompactEstTip}`
        : `${fmtExact(used)} tokens`;

      $('ov-ctx-body').innerHTML = `
        <div class="ov-ctx-row">
          <div class="ov-ctx-nums" title="${esc(usedTitle)}">${usedPrefix}${esc(fmtTokens(used))} <span class="hero-sep">/ ${esc(fmtTokens(limit))}</span></div>
          ${rightPctHtml}
        </div>
        <div class="ov-ctx-bar" role="img" aria-label="${esc(t.secBreakdown)}">${segsHtml}</div>
        <div class="legend-grid ov-ctx-legend">${legendHtml}</div>
        <div class="ov-ctx-sub">
          <span>${esc(t.kpiCache)} ${Math.round((d.current.cacheHitRate || 0) * 100)}%</span>
          <span>·</span>
          <span>${esc(t.kpiDelta)} ${esc(ldStr)}</span>
          <span>·</span>
          <span>${esc(t.costEst)} ${esc(fmtUsd(d.session.costUsd))}</span>
        </div>
      `;
      bindCategoryClicks($('ov-ctx-body'));
    }

    // 3. 5h / 7d Local Burn Cards (Unified USD Cost + Cache Hit)
    const w5 = u?.windows?.['5h'];
    const w7 = u?.windows?.['7d'];
    const w5Tok = w5 ? `${t.callsUnit(w5.calls)} · ${t.convsUnit(w5.conversations)}` : '—';
    const w5Sub = w5
      ? `${t.kpiCache} ${Math.round((w5.cacheHitRate || 0) * 100)}% · ${t.cacheSaved(fmtUsd(w5.cacheSavedUsd))}`
      : '—';
    const w7Tok = w7 ? `${t.callsUnit(w7.calls)} · ${t.convsUnit(w7.conversations)}` : '—';
    const w7Sub = w7
      ? `${t.kpiCache} ${Math.round((w7.cacheHitRate || 0) * 100)}% · ${t.cacheSaved(fmtUsd(w7.cacheSavedUsd))}`
      : '—';
    $('ov-burn-grid').innerHTML = `
      <div class="burn-mini">
        <div class="kpi-label">${esc(t.ovBurn5h)}</div>
        <div class="burn-mini-val">${esc(w5 ? fmtUsd(w5.costUsd) : '$0.00')}</div>
        <div class="burn-mini-tok">${esc(w5Tok)}</div>
        <div class="burn-mini-sub">${esc(w5Sub)}</div>
      </div>
      <div class="burn-mini">
        <div class="kpi-label">${esc(t.ovBurn7d)}</div>
        <div class="burn-mini-val">${esc(w7 ? fmtUsd(w7.costUsd) : '$0.00')}</div>
        <div class="burn-mini-tok">${esc(w7Tok)}</div>
        <div class="burn-mini-sub">${esc(w7Sub)}</div>
      </div>
    `;
  }

  function renderQuota() {
    if (state.tab !== 'quota') return;
    const cfg = effectiveConfig();
    const t = I18N[cfg.lang] || I18N.zh;
    const q = state.quotaData;
    const u = state.usageData;

    if (!q || !q.available) {
      $('q-plan-name').textContent = '—';
      $('q-sync-time').textContent = '';
      $('q-credits-row').classList.add('hidden');
      $('q-pools-list').innerHTML = `<div class="card sec-note">${esc(t.quotaUnavailable)}</div>`;
      return;
    }

    $('q-plan-name').textContent = q.planName || q.planTier || 'Antigravity';
    $('q-sync-time').textContent = q.fetchedAt ? t.qSyncAt(fmtTime(q.fetchedAt)) : '';
    const cr = q.credits || {};
    if (cr.prompt !== null || cr.flow !== null) {
      $('q-credits-row').classList.remove('hidden');
      $('q-credits-row').textContent = t.qCredits(cr.prompt ?? '—', cr.flow ?? '—');
    } else {
      $('q-credits-row').classList.add('hidden');
    }

    $('q-pools-list').innerHTML = (q.groups || [])
      .map((group) => {
        const isOpen = state.expandedPools.has(group.id);
        const lanesHtml = (group.buckets || []).map((b) => renderBucketLane(b, cfg, t, true)).join('');
        const c5 = localBurnForGroup(group, '5h', u);
        const c7 = localBurnForGroup(group, '7d', u);
        const corrParts = [];
        if (c5) corrParts.push(t.qCorr5h(fmtUsd(c5.costUsd), c5.calls));
        if (c7) corrParts.push(t.qCorr7d(fmtUsd(c7.costUsd), c7.calls));
        const corrHtml = corrParts.length
          ? `<div class="q-corr">${corrParts.map((s) => `<div>${esc(s)}</div>`).join('')}</div>`
          : '';
        const chipsHtml = (group.models || [])
          .map((m) => {
            const tag = m.tagTitle
              ? `<span class="q-chip-tag ${/leaving/i.test(m.tagTitle) ? 'leaving' : ''}">${esc(m.tagTitle)}</span>`
              : '';
            return `<span class="q-chip">${esc(m.label)}${tag}</span>`;
          })
          .join('');
        const showAlertPace = group.worstPace === 'fast' || group.worstPace === 'low' || group.worstPace === 'critical';
        const paceBadgeHtml = showAlertPace
          ? `<span class="pace-pill ${esc(group.worstPace)}">${esc(paceLabel(group.worstPace, t))}</span>`
          : '';
        return `
          <section class="card section q-pool-card">
            <div class="cb-group-head">
              <span class="cb-title">${esc(group.name)}</span>
              ${paceBadgeHtml}
            </div>
            ${lanesHtml}
            ${corrHtml}
            <div class="tool-wrap" style="margin-top:2px">
              <button type="button" class="collapse-btn pool-toggle" data-pool="${esc(group.id)}" aria-expanded="${isOpen}">
                <span>${esc(t.qModelsToggle((group.models || []).length))}</span>
                <svg class="chev" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 4.5 6 7.5 9 4.5"/></svg>
              </button>
              <div class="q-model-chips ${isOpen ? '' : 'hidden'}">${chipsHtml}</div>
            </div>
          </section>
        `;
      })
      .join('');

    $('q-pools-list').querySelectorAll('.pool-toggle[data-pool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pool;
        if (state.expandedPools.has(id)) state.expandedPools.delete(id);
        else state.expandedPools.add(id);
        renderQuota();
      });
    });
  }

  function render() {
    const cfg = effectiveConfig();
    syncControls(cfg);

    $('view-overview').classList.toggle('hidden', state.tab !== 'overview');
    $('view-quota').classList.toggle('hidden', state.tab !== 'quota');
    $('view-context').classList.toggle('hidden', state.tab !== 'context');
    $('view-usage').classList.toggle('hidden', state.tab !== 'ledger');

    const t = I18N[cfg.lang] || I18N.zh;
    const d = state.data;

    if (!d || !d.hasData) {
      $('empty-state').classList.remove('hidden');
      $('dashboard').classList.add('hidden');
      $('orch-badge').classList.add('hidden');
      $('live-dot').classList.add('idle');
      $('live-dot').title = t.statusIdle;
      syncCardLocations(cfg);
      renderUsage();
      renderQuota();
      renderOverview();
      return;
    }

    $('empty-state').classList.add('hidden');
    $('dashboard').classList.remove('hidden');
    $('live-dot').classList.toggle('idle', !d.isActive);
    $('live-dot').title = d.isActive ? t.statusActive : t.statusIdle;

    syncCardLocations(cfg);
    renderUsage();
    renderQuota();

    const models = Array.isArray(d.models) && d.models.length
      ? d.models
      : (d.modelDisplay ? [{ index: 0, id: d.model, display: d.modelDisplay, calls: d.session?.apiCalls || 1, roles: [], isLatest: true }] : []);

    $('orch-badge').classList.toggle('hidden', !d.orchestratorMode);

    const limit = cfg.contextLimit === 'auto' ? d.modelLimit || 1_000_000 : Number(cfg.contextLimit) || d.modelLimit || 1_000_000;
    const used = d.current.promptTokens;
    const denom = Math.max(limit, used, 1);
    const pctRaw = limit > 0 ? (used / limit) * 100 : 0;
    const pctText = pctRaw < 1 && pctRaw > 0 ? pctRaw.toFixed(1) : Math.round(pctRaw);

    const warnPct = Number(cfg.warnPct) || 70;
    const dangerPct = Math.max(warnPct + 1, Number(cfg.dangerPct) || 85);
    const stateLevel = pctRaw >= dangerPct ? 'danger' : pctRaw >= warnPct ? 'warn' : 'ok';

    // Alert banner (only when approaching/exceeding threshold)
    const banner = $('alert-banner');
    banner.className = 'alert hidden';
    if (stateLevel === 'danger') {
      banner.className = 'alert danger';
      banner.textContent = t.dangerAlert(pctText);
    } else if (stateLevel === 'warn') {
      banner.className = 'alert warn';
      banner.textContent = t.warnAlert(pctText);
    }

    // Unified Context Hero
    const usedPrefix = d.current.isEstimated ? '~' : '';
    const usedTitle = d.current.isEstimated
      ? `${fmtExact(used)} tokens · ${t.postCompactEstTip}`
      : `${fmtExact(used)} tokens`;
    $('hero-used').textContent = `${usedPrefix}${fmtTokens(used)}`;
    $('hero-used').title = usedTitle;
    $('hero-limit').textContent = fmtTokens(limit);
    $('hero-pct').textContent = `${pctText}%`;
    $('hero-pct').classList.toggle('hidden', stateLevel !== 'ok');

    const pill = $('status-pill');
    if (stateLevel === 'ok') {
      pill.className = 'status-pill hidden';
    } else {
      pill.className = `status-pill ${stateLevel}`;
      pill.textContent = `${pctText}% · ${stateLevel === 'danger' ? t.dangerState : t.warnState}`;
    }

    $('hero-updated').textContent = fmtTime(d.current.lastUpdatedAt);

    const cats = buildBreakdownCats(d.breakdown, t);
    const totalB = cats.reduce((a, c) => a + c.val, 0) || 1;
    $('stack-bar').innerHTML = renderBreakdownSegs(cats, denom, 'stack-seg', t);
    $('breakdown-legend').innerHTML = renderBreakdownLegend(cats, totalB, t);
    bindCategoryClicks($('hero-card'));

    const remaining = Math.max(0, limit - used);
    $('hero-remaining').textContent = t.remaining(fmtTokens(remaining));
    $('hero-next').textContent = t.nextTurn(fmtTokens(d.current.nextTurnEstimate));

    // 3-column borderless stat strip
    $('lbl-kpi-cache').textContent = t.kpiCache;
    $('kpi-cache').textContent = `${Math.round((d.current.cacheHitRate || 0) * 100)}%`;
    $('kpi-cache-sub').textContent = t.kpiCacheSub(fmtTokens(d.current.cacheRead));

    $('lbl-kpi-delta').textContent = t.kpiDelta;
    const ld = d.current.lastDelta || 0;
    $('kpi-delta').textContent = `${ld >= 0 ? '+' : '-'}${fmtTokens(Math.abs(ld))}`;
    $('kpi-delta-sub').textContent = t.kpiDeltaSub(d.session.apiCalls, d.session.toolCalls);

    $('lbl-kpi-output').textContent = t.kpiOutput;
    $('kpi-output').textContent = fmtTokens(d.current.outputTokens);
    $('kpi-output-sub').textContent = t.kpiOutputSub(fmtTokens(d.session.totalOutput));

    const tools = d.toolBreakdown || [];
    $('tool-wrap').classList.toggle('hidden', tools.length === 0);
    if (tools.length) {
      $('lbl-tools-toggle').textContent = t.toolsToggle(tools.length);
      $('btn-tools-toggle').setAttribute('aria-expanded', String(state.toolsOpen));
      $('tool-list').classList.toggle('hidden', !state.toolsOpen);
      const maxTool = Math.max(...tools.map((x) => x.tokens), 1);
      $('tool-list').innerHTML = tools
        .map((item) => {
          const w = Math.max(3, Math.round((item.tokens / maxTool) * 100));
          return `
            <div class="bar-row">
              <div class="bar-row-top">
                <span class="bar-row-name">${esc(item.name)} ×${item.count}</span>
                <span class="bar-row-val">${esc(fmtTokens(item.tokens))}</span>
              </div>
              <div class="micro-track"><div class="micro-fill" style="width:${w}%;background:var(--cw-cat-tools)"></div></div>
            </div>
          `;
        })
        .join('');
    }

    // Multi-model / Orchestrator section
    const { visible: ovVis } = normalizeOverviewPrefs(cfg);
    const showModels = models.length > 1 || (state.tab === 'overview' && ovVis.ctx_models && models.length >= 1);
    $('sec-models').classList.toggle('hidden', !showModels);
    if (showModels) {
      $('lbl-sec-models').textContent = t.secModels;
      $('models-note').textContent = t.modelsNote(models.length);
      const totalCalls = Math.max(1, d.session.apiCalls || models.reduce((a, m) => a + (m.calls || 0), 0));
      $('models-list').innerHTML = models
        .map((m) => {
          const shareW = Math.max(4, Math.round(((m.calls || 0) / totalCalls) * 100));
          const roleText = (m.roles || []).map((r) => roleLabel(r, t)).join(' / ');
          const rolesHtml = roleText
            ? `<span class="model-role-inline">· ${esc(roleText)}</span>`
            : '';
          const latestHtml = (d.isActive && m.isLatest)
            ? `<span class="active-step-dot" title="${esc(t.latestTag)}"></span>`
            : '';
          const hitPct = Math.round((m.cacheHitRate || 0) * 100);
          return `
            <div class="model-row">
              <div class="model-row-head">
                <div class="model-row-left">
                  <span class="model-dot" style="background:${modelColor(m.index)}"></span>
                  <span class="model-row-name">${esc(m.display)}</span>
                  ${rolesHtml}
                  ${latestHtml}
                </div>
                <span class="model-row-calls">${esc(fmtUsd(m.costUsd))} · ${esc(t.callsUnit(m.calls))} · ${shareW}%</span>
              </div>
              <div class="micro-track"><div class="micro-fill" style="width:${shareW}%;background:${modelColor(m.index)}"></div></div>
              <div class="model-row-stats">
                <span>${esc(t.modelStatsLine(hitPct, fmtTokens(m.totalUncachedInput), fmtTokens(m.totalCacheRead), fmtTokens(m.totalOutput)))}</span>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // Timeline section (always rendered; also pinnable on Overview)
    const renderTl = state.tab === 'context' || (state.tab === 'overview' && ovVis.ctx_timeline);
    $('sec-timeline').classList.toggle('hidden', !renderTl);
    if (renderTl) {
      $('lbl-sec-timeline').textContent = t.secTimeline;
      renderTimeline(d.timeline || [], limit, warnPct, models, t);
    }

    // Top consumers section
    const renderCons = state.tab === 'context' || (state.tab === 'overview' && ovVis.ctx_consumers);
    $('sec-consumers').classList.toggle('hidden', !renderCons);
    if (renderCons) {
      $('lbl-sec-consumers').textContent = t.secConsumers;
      const list = d.topConsumers || [];
      $('consumers-note').textContent = list.length ? `Top ${list.length}` : '';
      if (!list.length) {
        $('consumers-list').innerHTML = `<div class="sec-note">${esc(t.noConsumers)}</div>`;
      } else {
        const maxC = Math.max(...list.map((c) => c.tokens), 1);
        $('consumers-list').innerHTML = list
          .map((c) => {
            const w = Math.max(3, Math.round((c.tokens / maxC) * 100));
            const sharePct = Math.round((c.share || 0) * 100);
            const hasStep = Number.isFinite(Number(c.stepIndex));
            const lbl = formatAnalyzedLabel(c, t);
            return `
              <div class="bar-row${hasStep ? ' clickable' : ''}" ${hasStep ? `data-step="${Number(c.stepIndex)}" role="button" tabindex="0"` : ''}>
                <div class="bar-row-top">
                  <span class="bar-row-name" title="${esc(lbl)}">${esc(lbl)}</span>
                  <span class="bar-row-val">${esc(fmtTokens(c.tokens))} (${sharePct}%)${hasStep ? ' ›' : ''}</span>
                </div>
                <div class="micro-track"><div class="micro-fill" style="width:${w}%"></div></div>
              </div>
            `;
          })
          .join('');
        $('consumers-list').querySelectorAll('.bar-row[data-step]').forEach((row) => {
          const open = () => {
            const idx = Number(row.dataset.step);
            if (Number.isFinite(idx)) inspectStep(idx);
          };
          row.addEventListener('click', open);
          row.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              open();
            }
          });
        });
      }
    }

    renderInspector();

    // Collapsible Session totals section
    $('lbl-sec-session').textContent = t.secSession;
    $('btn-copy-conv').textContent = t.copyId;
    const s = d.session;
    $('session-summary-note').textContent = `${fmtUsd(s.costUsd)} · ${fmtBytes(s.transcriptBytes)}`;
    const sessItems = [
      [t.costEst, `${fmtUsd(s.costUsd)} (${t.cacheSaved(fmtUsd(s.cacheSavedUsd))})`],
      [t.totalInput, fmtExact(s.totalUncachedInput)],
      [t.totalCache, fmtExact(s.totalCacheRead)],
      [t.totalOutput, fmtExact(s.totalOutput)],
      [t.compactions, String(s.compactionCount || 0)],
      [t.transcriptSize, fmtBytes(s.transcriptBytes)],
    ];
    $('session-grid').innerHTML = sessItems
      .map(([k, v]) => `<div class="sess-item"><span class="sess-k">${esc(k)}</span><span class="sess-v">${esc(v)}</span></div>`)
      .join('');

    renderOverview();
  }

  function inspKindMeta(item, t) {
    if (item.subKind === 'checkpoint') return { cls: 'checkpoint', text: t.inspKindCheckpoint };
    if (item.subKind === 'error') return { cls: 'error', text: t.inspKindError };
    if (item.kind === 'user') return { cls: 'user', text: t.inspKindUser };
    if (item.kind === 'assistant') return { cls: 'assistant', text: t.inspKindAssistant };
    if (item.kind === 'tool') return { cls: 'tool', text: t.inspKindTool };
    return { cls: 'system', text: t.inspKindSystem };
  }

  async function copyTextToClipboard(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall through to execCommand fallback inside restricted webviews.
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function buildCopyPayload(detail) {
    if (!detail) return '';
    return [
      detail.thinking ? `[Thinking]\n${detail.thinking}` : '',
      detail.content || '',
      detail.error ? `[Error]\n${detail.error}` : '',
      ...(detail.toolCalls || []).map((tc) => `[Tool: ${tc.name}]\n${tc.argsText}`),
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  function getCachedStepDetail(rowId) {
    const conv = state.conv || currentConv();
    const insp = state.inspector;
    return (
      insp.detailCache.get(`${conv}:${rowId}:full`) ||
      insp.detailCache.get(`${conv}:${rowId}:default`) ||
      null
    );
  }

  function renderStepDetailHtml(rowId, t) {
    const detail = getCachedStepDetail(rowId);

    if (!detail) {
      return `<div class="insp-detail"><div class="sec-note">${esc(t.inspLoading)}</div></div>`;
    }

    const parts = [];
    const metaBits = [];
    if (detail.modelDisplay) metaBits.push(detail.modelDisplay);
    if (detail.createdAt) metaBits.push(fmtTime(detail.createdAt));
    if (Number.isFinite(detail.promptTokens)) {
      const dStr = detail.delta >= 0 ? `+${fmtTokens(detail.delta)}` : `-${fmtTokens(Math.abs(detail.delta))}`;
      metaBits.push(`${fmtExact(detail.promptTokens)} (${dStr})`);
      metaBits.push(`${t.kpiOutput} ${fmtExact(detail.outputTokens || 0)}`);
    } else if (detail.estTokens > 0) {
      metaBits.push(`~${fmtTokens(detail.estTokens)} tokens`);
    }

    parts.push(`
      <div class="insp-detail-head">
        <span>${esc(metaBits.join(' · ') || detail.type)}</span>
        <button type="button" class="ghost-btn sm insp-copy-btn" data-row="${rowId}">${esc(t.inspCopy)}</button>
      </div>
    `);

    if (detail.thinking) {
      parts.push(`
        <details class="insp-details">
          <summary>${esc(t.inspSecThinking(detail.thinkingTotalChars || detail.thinking.length))}</summary>
          <pre class="insp-code">${esc(detail.thinking)}</pre>
        </details>
      `);
    }

    if (detail.content) {
      parts.push(`
        <div class="insp-block">
          <div class="insp-block-head">
            <span class="insp-block-title">${esc(t.inspSecContent)} (${fmtExact(detail.contentTotalChars || detail.content.length)})</span>
            ${detail.contentTruncated ? `<button type="button" class="ghost-btn sm insp-full-btn" data-row="${rowId}">${esc(t.inspLoadFull(detail.contentTotalChars))}</button>` : ''}
          </div>
          <pre class="insp-code">${esc(detail.content)}</pre>
        </div>
      `);
    }

    if (Array.isArray(detail.toolCalls) && detail.toolCalls.length) {
      const tcHtml = detail.toolCalls
        .map(
          (tc) => `
          <div class="insp-tc-card">
            <span class="insp-tc-name">${esc(tc.name)}${tc.summary && tc.summary !== tc.name ? ` · ${esc(tc.summary)}` : ''}</span>
            <pre class="insp-code">${esc(tc.argsText)}</pre>
          </div>
        `,
        )
        .join('');
      parts.push(`
        <details class="insp-details" ${detail.content ? '' : 'open'}>
          <summary>${esc(t.inspSecToolCalls(detail.toolCalls.length))}</summary>
          ${tcHtml}
        </details>
      `);
    }

    if (detail.error) {
      parts.push(`
        <div class="insp-block">
          <span class="insp-block-title" style="color:var(--cw-danger)">${esc(t.inspSecError)}</span>
          <pre class="insp-code">${esc(detail.error)}</pre>
        </div>
      `);
    }

    return `<div class="insp-detail">${parts.join('')}</div>`;
  }

  function buildBreakdownCats(breakdown, t) {
    const b = breakdown || {};
    return [
      { key: 'systemBaseline', name: t.catSys, val: b.systemBaseline || 0, color: 'var(--cw-cat-sys)' },
      { key: 'user', name: t.catUser, val: b.user || 0, color: 'var(--cw-cat-user)' },
      { key: 'tools', name: t.catTools, val: b.tools || 0, color: 'var(--cw-cat-tools)' },
      { key: 'assistant', name: t.catAsst, val: b.assistant || 0, color: 'var(--cw-cat-asst)' },
      { key: 'systemMessages', name: t.catMsg, val: b.systemMessages || 0, color: 'var(--cw-cat-msg)' },
    ];
  }

  function renderBreakdownSegs(cats, denom, segClass, t) {
    return cats
      .filter((c) => c.val > 0)
      .map((c) => {
        const w = ((c.val / denom) * 100).toFixed(2);
        const title = `${c.name}: ${fmtExact(c.val)} · ${t.inspClickCatHint}`;
        return `<div class="${segClass} clickable" data-cat="${c.key}" role="button" tabindex="0" style="width:${w}%;background:${c.color}" title="${esc(title)}"></div>`;
      })
      .join('');
  }

  function renderBreakdownLegend(cats, totalB, t) {
    return cats
      .map((c) => {
        const pct = Math.round((c.val / totalB) * 100);
        return `
          <div class="legend-item clickable" data-cat="${c.key}" role="button" tabindex="0" title="${esc(c.name)} · ${esc(t.inspClickCatHint)}">
            <div class="legend-left">
              <span class="legend-dot" style="background:${c.color}"></span>
              <span class="legend-name">${esc(c.name)}</span>
            </div>
            <span class="legend-val">${esc(fmtTokens(c.val))} · ${pct}%</span>
          </div>
        `;
      })
      .join('');
  }

  function bindCategoryClicks(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('[data-cat]').forEach((el) => {
      const cat = el.dataset.cat;
      const open = () => openCategoryInspector(cat);
      el.addEventListener('click', open);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function renderInspector() {
    const sheet = $('inspector-sheet');
    if (!sheet) return;
    if (!state.inspector.open) {
      sheet.classList.add('hidden');
      return;
    }
    sheet.classList.remove('hidden');

    const cfg = effectiveConfig();
    const t = I18N[cfg.lang] || I18N.zh;
    const insp = state.inspector;
    const data = insp.data;

    $('btn-insp-close').title = t.inspBack;
    $('btn-insp-close').setAttribute('aria-label', t.inspBack);
    $('btn-insp-x').title = t.inspClose;
    $('btn-insp-x').setAttribute('aria-label', t.inspClose);

    const catTitleMap = {
      user: t.inspFilterUser,
      assistant: t.inspFilterAssistant,
      tool: t.inspFilterTool,
      system: t.inspFilterSystem,
    };
    const suffix = insp.baselineFocused
      ? t.catSys
      : insp.kind !== 'all' && catTitleMap[insp.kind]
        ? catTitleMap[insp.kind]
        : '';
    $('lbl-sec-inspector').textContent = suffix ? `${t.secInspector} · ${suffix}` : t.secInspector;

    const baseCard = $('inspector-baseline-card');
    if (insp.baselineFocused && state.data?.hasData) {
      const sysVal = state.data.breakdown?.systemBaseline || 0;
      const totalUsed = state.data.current?.promptTokens || 1;
      const sysPct = Math.round((sysVal / totalUsed) * 100);
      baseCard.innerHTML = `
        <div class="insp-baseline-title">${esc(t.inspBaselineTitle(fmtExact(sysVal), sysPct))}</div>
        <div>${esc(t.inspBaselineDesc)}</div>
      `;
      baseCard.classList.remove('hidden');
      $('inspector-notice').classList.add('hidden');
    } else {
      baseCard.classList.add('hidden');
      $('inspector-notice').classList.remove('hidden');
      $('inspector-notice').textContent = t.inspNotice;
    }

    $('inspector-search').placeholder = t.inspSearchPlaceholder;
    if ($('inspector-search').value !== insp.q) {
      $('inspector-search').value = insp.q;
    }

    $('btn-insp-order').textContent = insp.order === 'asc' ? t.inspOrderAsc : t.inspOrderDesc;

    const updateBar = $('inspector-update-bar');
    if (updateBar) {
      updateBar.textContent = t.inspHasUpdates;
      updateBar.classList.toggle('hidden', !insp.hasUpdates);
    }

    if (!data || !data.found) {
      $('inspector-note').textContent = insp.loading ? t.inspLoading : '';
      $('inspector-filters').innerHTML = '';
      $('btn-insp-scope').classList.add('hidden');
      $('inspector-list').innerHTML = `<div class="sec-note" style="padding:10px 2px">${esc(insp.loading ? t.inspLoading : t.inspEmpty)}</div>`;
      $('inspector-more-wrap').classList.add('hidden');
      return;
    }

    const srcLabel = data.source === 'full' ? t.inspSourceFull : t.inspSourceCompact;
    $('inspector-note').textContent = `${data.filteredTotal ?? 0} / ${data.total ?? 0} · ${srcLabel}`;

    const scopeBtn = $('btn-insp-scope');
    if (data.hasCheckpoint) {
      scopeBtn.classList.remove('hidden');
      scopeBtn.textContent =
        data.scope === 'active'
          ? t.inspScopeActive(data.activeCount ?? 0)
          : t.inspScopeAll(data.total ?? 0);
    } else {
      scopeBtn.classList.add('hidden');
    }

    const counts = data.counts || {};
    const filterDefs = [
      ['all', t.inspFilterAll, counts.all || 0],
      ['user', t.inspFilterUser, counts.user || 0],
      ['assistant', t.inspFilterAssistant, counts.assistant || 0],
      ['tool', t.inspFilterTool, counts.tool || 0],
      ['system', t.inspFilterSystem, counts.system || 0],
    ];
    $('inspector-filters').innerHTML = filterDefs
      .map(
        ([k, lbl, cnt]) =>
          `<button type="button" class="insp-pill ${insp.kind === k ? 'active' : ''}" data-kind="${k}">${esc(lbl)}<span class="insp-pill-cnt">${cnt}</span></button>`,
      )
      .join('');
    $('inspector-filters').querySelectorAll('.insp-pill[data-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        insp.kind = btn.dataset.kind;
        insp.baselineFocused = false;
        insp.expandedRowId = null;
        fetchInspectorSteps({ append: false });
      });
    });

    const items = [...(data.items || [])];
    // If an externally clicked step (e.g. from Timeline/Top Consumers) isn't in this page yet, pin it at top.
    if (
      insp.expandedRowId !== null &&
      !items.some((it) => it.rowId === insp.expandedRowId)
    ) {
      const cached = getCachedStepDetail(insp.expandedRowId);
      if (cached) {
        items.unshift({ ...cached, _pinned: true });
      }
    }

    const listEl = $('inspector-list');
    if (!items.length) {
      listEl.innerHTML = `<div class="sec-note" style="padding:10px 2px">${esc(t.inspEmpty)}</div>`;
    } else {
      listEl.innerHTML = items
        .map((it) => {
          const km = inspKindMeta(it, t);
          const rid = Number.isFinite(it.rowId) ? it.rowId : it.stepIndex;
          const isOpen = insp.expandedRowId === rid;
          const isFlash = insp.flashRowId === rid;
          const tokText = Number.isFinite(it.promptTokens)
            ? `${fmtTokens(it.promptTokens)} (${it.delta >= 0 ? '+' : '-'}${fmtTokens(Math.abs(it.delta || 0))})`
            : `~${fmtTokens(it.estTokens || 0)}`;
          const compTag = it.compactedOut
            ? `<span class="insp-comp-tag">${esc(t.inspCompactedTag)}</span>`
            : '';
          const pinTag = it._pinned
            ? `<span class="insp-comp-tag">${esc(t.inspPinnedNote)}</span>`
            : '';
          const previewHtml = !isOpen && it.preview
            ? `<div class="insp-preview">${esc(it.preview)}</div>`
            : '';
          const detailHtml = isOpen ? renderStepDetailHtml(rid, t) : '';
          return `
            <div class="insp-item ${it.compactedOut ? 'compacted' : ''} ${isFlash ? 'flash' : ''}" data-row-wrap="${rid}">
              <button type="button" class="insp-row" data-row="${rid}" data-step="${it.stepIndex}" aria-expanded="${isOpen}">
                <div class="insp-row-top">
                  <div class="insp-row-left">
                    <span class="insp-kind ${km.cls}">${esc(km.text)}</span>
                    <span class="insp-step-id">#${it.stepIndex}</span>
                    <span class="insp-title" title="${esc(it.label)}">${esc(it.label)}</span>
                  </div>
                  <div class="insp-meta">
                    ${pinTag}
                    ${compTag}
                    <span>${esc(tokText)}</span>
                    <span>${isOpen ? '▾' : '▸'}</span>
                  </div>
                </div>
                ${previewHtml}
              </button>
              ${detailHtml}
            </div>
          `;
        })
        .join('');

      listEl.querySelectorAll('.insp-row[data-row]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rowId = Number(btn.dataset.row);
          const stepIndex = Number(btn.dataset.step);
          if (!Number.isFinite(rowId)) return;
          if (insp.expandedRowId === rowId) {
            insp.expandedRowId = null;
            renderInspector();
            return;
          }
          insp.expandedRowId = rowId;
          renderInspector();
          fetchStepDetail({ rowId, stepIndex });
        });
      });

      listEl.querySelectorAll('.insp-full-btn[data-row]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const rowId = Number(btn.dataset.row);
          if (Number.isFinite(rowId)) fetchStepDetail({ rowId, maxChars: 400000 });
        });
      });

      listEl.querySelectorAll('.insp-copy-btn[data-row]').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const rowId = Number(btn.dataset.row);
          const payload = buildCopyPayload(getCachedStepDetail(rowId));
          if (!payload) return;
          const ok = await copyTextToClipboard(payload);
          showToast(ok ? t.inspCopied : t.copyFailed);
        });
      });
    }

    const rem = Math.max(0, (data.filteredTotal || 0) - (data.items?.length || 0));
    $('inspector-more-wrap').classList.toggle('hidden', rem <= 0);
    if (rem > 0) {
      $('btn-insp-more').textContent = t.inspLoadMore(rem);
    }
  }

  async function fetchInspectorSteps({ append = false } = {}) {
    const conv = state.conv || currentConv();
    if (!conv) return;
    const insp = state.inspector;
    insp.loading = true;
    if (!insp.data) renderInspector();

    const currentLen = insp.data?.items?.length || 0;
    const offset = append ? currentLen : 0;
    const limit = append
      ? insp.pageSize
      : Math.min(200, Math.max(insp.pageSize, currentLen || insp.pageSize));

    const q = new URLSearchParams();
    q.set('conversationId', conv);
    q.set('kind', insp.kind);
    if (insp.scope !== 'auto') q.set('scope', insp.scope);
    if (insp.q.trim()) q.set('q', insp.q.trim());
    q.set('order', insp.order);
    q.set('limit', String(limit));
    q.set('offset', String(offset));

    const fetcher = window.sidecar?.fetch ? window.sidecar.fetch.bind(window.sidecar) : fetch;
    try {
      const res = await fetcher(`/api/steps?${q.toString()}`, { method: 'GET' });
      if (!res.ok) return;
      const payload = await res.json();
      if ((state.conv || currentConv()) !== conv) return;
      if (payload.etag) insp.etag = payload.etag;
      if (append && insp.data?.items) {
        const seen = new Set(insp.data.items.map((it) => it.rowId));
        const merged = [...insp.data.items];
        for (const it of payload.items || []) {
          if (!seen.has(it.rowId)) {
            seen.add(it.rowId);
            merged.push(it);
          }
        }
        insp.data = { ...payload, items: merged };
      } else {
        insp.data = payload;
        insp.hasUpdates = false;
      }
    } catch {
      // Keep prior inspector snapshot on transient read errors.
    } finally {
      insp.loading = false;
      renderInspector();
    }
  }

  async function fetchStepDetail({ rowId = null, stepIndex = null, maxChars = 60000 } = {}) {
    const conv = state.conv || currentConv();
    const hasRow = rowId !== null && Number.isFinite(rowId);
    const hasStep = stepIndex !== null && Number.isFinite(stepIndex);
    if (!conv || (!hasRow && !hasStep)) return null;
    const insp = state.inspector;
    const isFull = maxChars > 60000;
    const cacheSuffix = isFull ? 'full' : 'default';
    if (hasRow) {
      const cacheKey = `${conv}:${rowId}:${cacheSuffix}`;
      if (insp.detailCache.has(cacheKey)) {
        renderInspector();
        return insp.detailCache.get(cacheKey);
      }
    }

    const q = new URLSearchParams();
    q.set('conversationId', conv);
    if (hasRow) q.set('rowId', String(rowId));
    if (hasStep) q.set('stepIndex', String(stepIndex));
    q.set('maxChars', String(maxChars));
    const fetcher = window.sidecar?.fetch ? window.sidecar.fetch.bind(window.sidecar) : fetch;
    try {
      const res = await fetcher(`/api/step?${q.toString()}`, { method: 'GET' });
      if (!res.ok) return null;
      const payload = await res.json();
      if (!payload.found || !payload.step) return null;
      if (payload.etag) insp.etag = payload.etag;
      const resolvedRowId = Number.isFinite(payload.step.rowId) ? payload.step.rowId : rowId;
      if (Number.isFinite(resolvedRowId)) {
        const finalKey = `${conv}:${resolvedRowId}:${cacheSuffix}`;
        insp.detailCache.set(finalKey, payload.step);
        if (insp.detailCache.size > 40) insp.detailCache.delete(insp.detailCache.keys().next().value);
      }
      renderInspector();
      return payload.step;
    } catch {
      return null;
    }
  }

  async function openInspectorSheet({ kind = 'all', baselineFocused = false, stepIndex = null } = {}) {
    const insp = state.inspector;
    if (!insp.open) {
      insp.lastFocusedEl = document.activeElement;
    }
    insp.open = true;
    insp.baselineFocused = Boolean(baselineFocused);
    insp.kind = kind;
    insp.q = '';
    insp.hasUpdates = false;
    if (stepIndex !== null && Number.isFinite(stepIndex)) {
      if (insp.data?.hasCheckpoint && stepIndex <= insp.data.lastCheckpointStepIndex) {
        insp.scope = 'all';
      }
      insp.expandedRowId = null;
      insp.flashRowId = null;
    } else {
      insp.expandedRowId = null;
      insp.flashRowId = null;
    }
    document.body.classList.add('sheet-open');
    renderInspector();
    $('btn-insp-close')?.focus();

    const body = $('inspector-sheet-body');
    if (body && stepIndex === null) body.scrollTop = 0;

    if (stepIndex !== null && Number.isFinite(stepIndex)) {
      const [, detail] = await Promise.all([
        fetchInspectorSteps({ append: false }),
        fetchStepDetail({ stepIndex }),
      ]);
      const rid = detail && Number.isFinite(detail.rowId) ? detail.rowId : null;
      if (rid !== null) {
        insp.expandedRowId = rid;
        insp.flashRowId = rid;
        renderInspector();
        const wrap = document.querySelector(`.insp-item[data-row-wrap="${rid}"]`);
        if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => {
          if (state.inspector.flashRowId === rid) {
            state.inspector.flashRowId = null;
            document
              .querySelector(`.insp-item[data-row-wrap="${rid}"]`)
              ?.classList.remove('flash');
          }
        }, 1800);
      }
    } else {
      await fetchInspectorSteps({ append: false });
    }
  }

  function closeInspectorSheet() {
    const prevFocus = state.inspector.lastFocusedEl;
    state.inspector.open = false;
    state.inspector.baselineFocused = false;
    state.inspector.flashRowId = null;
    state.inspector.lastFocusedEl = null;
    document.body.classList.remove('sheet-open');
    renderInspector();
    if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') {
      prevFocus.focus();
    }
  }

  function openCategoryInspector(catKey) {
    if (catKey === 'systemBaseline') {
      return openInspectorSheet({ kind: 'all', baselineFocused: true });
    }
    const map = {
      user: 'user',
      tools: 'tool',
      assistant: 'assistant',
      systemMessages: 'system',
    };
    return openInspectorSheet({ kind: map[catKey] || 'all', baselineFocused: false });
  }

  async function inspectStep(stepIndex) {
    if (!Number.isFinite(stepIndex)) return;
    return openInspectorSheet({ kind: 'all', baselineFocused: false, stepIndex });
  }

  function checkAssetVersion(payload) {
    if (!payload?.assetVersion) return false;
    if (!state.assetVersion) {
      state.assetVersion = payload.assetVersion;
      return false;
    }
    if (state.assetVersion !== payload.assetVersion) {
      location.reload();
      return true;
    }
    return false;
  }

  async function fetchContext(force = false) {
    const conv = currentConv();
    if (conv !== state.conv) {
      state.conv = conv;
      state.etag = '';
      state.data = null;
      state.inspector.open = false;
      state.inspector.baselineFocused = false;
      state.inspector.scope = 'auto';
      state.inspector.data = null;
      state.inspector.etag = '';
      state.inspector.hasUpdates = false;
      state.inspector.expandedRowId = null;
      state.inspector.flashRowId = null;
      state.inspector.detailCache.clear();
      document.body.classList.remove('sheet-open');
      renderInspector();
    }

    const q = new URLSearchParams();
    if (conv) q.set('conversationId', conv);
    if (!force && state.etag) q.set('etag', state.etag);

    const fetcher = window.sidecar?.fetch ? window.sidecar.fetch.bind(window.sidecar) : fetch;
    try {
      const res = await fetcher(`/api/context?${q.toString()}`, { method: 'GET' });
      if (!res.ok) return;
      const payload = await res.json();
      if (checkAssetVersion(payload)) return;
      if (payload.etag) state.etag = payload.etag;
      if (payload.unchanged) return;
      if (payload.design) state.serverDesign = payload.design;
      state.data = payload;
      render();
      if (state.inspector.open && payload.hasData) {
        const insp = state.inspector;
        const isReading =
          insp.expandedRowId !== null ||
          Boolean(insp.q.trim()) ||
          ($('inspector-sheet-body')?.scrollTop || 0) > 20;
        if (isReading) {
          if (!insp.hasUpdates) {
            insp.hasUpdates = true;
            renderInspector();
          }
        } else {
          fetchInspectorSteps({ append: false });
        }
      }
    } catch {
      // Keep last known view; next poll retries automatically.
    }
  }

  async function fetchUsage(force = false) {
    const conv = currentConv();
    const q = new URLSearchParams();
    if (conv) q.set('conversationId', conv);
    if (force) q.set('force', '1');
    const fetcher = window.sidecar?.fetch ? window.sidecar.fetch.bind(window.sidecar) : fetch;
    try {
      const res = await fetcher(`/api/usage?${q.toString()}`, { method: 'GET' });
      if (!res.ok) return;
      const payload = await res.json();
      if (checkAssetVersion(payload)) return;
      if (payload.design) state.serverDesign = payload.design;
      state.usageData = payload;
      state.lastUsageFetchAt = Date.now();
      renderUsage();
      renderOverview();
      renderQuota();
    } catch {
      // Keep last known usage view.
    }
  }

  async function fetchQuota(force = false) {
    const q = force ? '?force=1' : '';
    const fetcher = window.sidecar?.fetch ? window.sidecar.fetch.bind(window.sidecar) : fetch;
    try {
      const res = await fetcher(`/api/quota${q}`, { method: 'GET' });
      if (!res.ok) return;
      const payload = await res.json();
      if (checkAssetVersion(payload)) return;
      state.quotaData = payload;
      state.lastQuotaFetchAt = Date.now();
      renderOverview();
      renderQuota();
    } catch {
      // Keep last known quota data.
    }
  }

  function schedulePoll() {
    clearTimeout(state.pollTimer);
    const delay = document.hidden
      ? POLL_HIDDEN_MS
      : state.tab === 'ledger'
        ? POLL_USAGE_MS
        : state.tab === 'quota'
          ? POLL_QUOTA_MS
          : state.tab === 'overview'
            ? POLL_OVERVIEW_MS
            : POLL_ACTIVE_MS;
    state.pollTimer = setTimeout(async () => {
      const now = Date.now();
      if (state.tab === 'overview') {
        await fetchContext(false);
        if (now - state.lastQuotaFetchAt >= POLL_QUOTA_MS) await fetchQuota(false);
        if (now - state.lastUsageFetchAt >= POLL_QUOTA_MS) await fetchUsage(false);
      } else if (state.tab === 'quota') {
        await fetchQuota(false);
        if (now - state.lastUsageFetchAt >= POLL_QUOTA_MS) await fetchUsage(false);
      } else if (state.tab === 'ledger') {
        await fetchUsage(false);
        if (now - state.lastQuotaFetchAt >= POLL_BG_MS) await fetchQuota(false);
      } else {
        await fetchContext(false);
        if (now - state.lastUsageFetchAt >= POLL_BG_MS) await fetchUsage(false);
        if (now - state.lastQuotaFetchAt >= POLL_BG_MS) await fetchQuota(false);
      }
      schedulePoll();
    }, delay);
  }

  function switchTab(next) {
    if (!next || next === state.tab) return;
    state.tab = next;
    render();
    if (next === 'overview') {
      fetchContext(false);
      if (!state.quotaData) fetchQuota(false);
      if (!state.usageData) fetchUsage(false);
    } else if (next === 'quota') {
      fetchQuota(!state.quotaData);
      if (!state.usageData) fetchUsage(false);
    } else if (next === 'ledger') {
      fetchUsage(!state.usageData);
    } else if (next === 'context') {
      fetchContext(false);
    }
    schedulePoll();
  }

  // Event wiring
  $('btn-refresh').addEventListener('click', async () => {
    const btn = $('btn-refresh');
    btn.classList.add('spinning');
    try {
      await Promise.all([
        fetchQuota(true),
        fetchContext(true),
        fetchUsage(true),
        state.inspector.open ? fetchInspectorSteps({ append: false }) : Promise.resolve(),
      ]);
      const t = I18N[effectiveConfig().lang] || I18N.zh;
      showToast(t.refreshed);
    } finally {
      btn.classList.remove('spinning');
    }
  });

  const navTabs = [...document.querySelectorAll('.nav-tab[data-tab]')];
  navTabs.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelector('.nav-tabs')?.addEventListener('keydown', (e) => {
    const idx = navTabs.indexOf(document.activeElement);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % navTabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + navTabs.length) % navTabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = navTabs.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = navTabs[nextIdx];
      target.focus();
      switchTab(target.dataset.tab);
    }
  });

  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.jump));
  });

  document.querySelectorAll('#usage-windows .seg-btn[data-win]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.usageWindow = btn.dataset.win;
      render();
    });
  });

  $('sel-budget-5h').addEventListener('change', (e) => {
    state.userPrefs.budget5hUsd = Number(e.target.value) || 0;
    savePrefs();
    render();
  });

  $('sel-budget-today').addEventListener('change', (e) => {
    state.userPrefs.budgetTodayUsd = Number(e.target.value) || 0;
    savePrefs();
    render();
  });

  function closeDrawer() {
    if (!state.drawerOpen) return false;
    state.drawerOpen = false;
    $('drawer').classList.add('hidden');
    $('btn-customize').setAttribute('aria-expanded', 'false');
    return true;
  }

  $('btn-customize').addEventListener('click', () => {
    state.drawerOpen = !state.drawerOpen;
    $('drawer').classList.toggle('hidden', !state.drawerOpen);
    $('btn-customize').setAttribute('aria-expanded', String(state.drawerOpen));
  });

  document.addEventListener('click', (e) => {
    if (!state.drawerOpen) return;
    const drawer = $('drawer');
    const btn = $('btn-customize');
    if (drawer && !drawer.contains(e.target) && btn && !btn.contains(e.target)) {
      closeDrawer();
    }
  });

  $('btn-reset').addEventListener('click', () => {
    state.userPrefs = {};
    savePrefs();
    render();
    showToast((I18N[effectiveConfig().lang] || I18N.zh).resetDone);
  });

  document.querySelectorAll('.seg-btn[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.userPrefs.lang = btn.dataset.lang;
      savePrefs();
      render();
    });
  });

  $('sel-limit').addEventListener('change', (e) => {
    const val = e.target.value;
    state.userPrefs.contextLimit = val === 'auto' ? 'auto' : Number(val);
    savePrefs();
    render();
  });

  $('rng-warn').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    state.userPrefs.warnPct = val;
    if ((state.userPrefs.dangerPct ?? effectiveConfig().dangerPct) <= val) {
      state.userPrefs.dangerPct = Math.min(99, val + 5);
    }
    savePrefs();
    render();
  });

  $('rng-danger').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    const curWarn = state.userPrefs.warnPct ?? effectiveConfig().warnPct;
    state.userPrefs.dangerPct = Math.max(val, curWarn + 1);
    savePrefs();
    render();
  });

  $('btn-tools-toggle').addEventListener('click', () => {
    state.toolsOpen = !state.toolsOpen;
    render();
  });

  $('btn-copy-conv').addEventListener('click', async () => {
    const conv = state.conv || currentConv();
    if (!conv) return;
    try {
      await navigator.clipboard.writeText(conv);
      showToast((I18N[effectiveConfig().lang] || I18N.zh).copied);
    } catch {
      showToast(conv);
    }
  });

  let inspSearchTimer = null;
  $('inspector-search').addEventListener('input', (e) => {
    state.inspector.q = e.target.value || '';
    state.inspector.expandedRowId = null;
    clearTimeout(inspSearchTimer);
    inspSearchTimer = setTimeout(() => fetchInspectorSteps({ append: false }), 200);
  });

  $('inspector-update-bar')?.addEventListener('click', () => {
    state.inspector.hasUpdates = false;
    fetchInspectorSteps({ append: false });
  });

  $('btn-insp-scope').addEventListener('click', () => {
    const cur = state.inspector.data?.scope || 'active';
    state.inspector.scope = cur === 'active' ? 'all' : 'active';
    state.inspector.expandedRowId = null;
    fetchInspectorSteps({ append: false });
  });

  $('btn-insp-order').addEventListener('click', () => {
    state.inspector.order = state.inspector.order === 'asc' ? 'desc' : 'asc';
    fetchInspectorSteps({ append: false });
  });

  $('btn-insp-close').addEventListener('click', closeInspectorSheet);
  $('btn-insp-x').addEventListener('click', closeInspectorSheet);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.inspector.open) {
        closeInspectorSheet();
      } else if (closeDrawer()) {
        $('btn-customize')?.focus();
      }
    }
  });

  $('btn-insp-more').addEventListener('click', () => {
    fetchInspectorSteps({ append: true });
  });

  if (typeof ResizeObserver === 'function' && $('content')) {
    let resizeTimer = null;
    new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const cfg = effectiveConfig();
        const t = I18N[cfg.lang] || I18N.zh;
        const ovVis = normalizeOverviewPrefs(cfg).visible;
        if (state.data?.hasData && (state.tab === 'context' || (state.tab === 'overview' && ovVis.ctx_timeline))) {
          const limit =
            cfg.contextLimit === 'auto'
              ? state.data.modelLimit || 1_000_000
              : Number(cfg.contextLimit) || state.data.modelLimit || 1_000_000;
          const models = Array.isArray(state.data.models) ? state.data.models : [];
          renderTimeline(state.data.timeline || [], limit, Number(cfg.warnPct) || 70, models, t);
        }
        if (state.usageData?.windows && (state.tab === 'ledger' || (state.tab === 'overview' && ovVis.ledger_chart))) {
          const win = state.usageData.windows[state.usageWindow] || state.usageData.windows['5h'];
          if (win) renderUsageChart(win.buckets || [], t);
        }
      }, 80);
    }).observe($('content'));
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) fetchContext(false);
    schedulePoll();
  });

  // Initial render + start polling
  render();
  Promise.all([fetchQuota(false), fetchContext(true), fetchUsage(false)]).then(schedulePoll);
})();
