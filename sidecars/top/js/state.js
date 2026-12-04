export const POLL_ACTIVE_MS = 1500;
export const POLL_OVERVIEW_MS = 2000;
export const POLL_USAGE_MS = 5000;
export const POLL_QUOTA_MS = 15000;
export const POLL_BG_MS = 30000;
export const POLL_HIDDEN_MS = 10000;
export const PREFS_KEY = 'antigravity_top_prefs_v1';

export const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
export const currentConv = () => window.sidecar?.conversationId || params.get('conversationId') || '';

export const ALL_OVERVIEW_CARDS = [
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

export const DEFAULT_OVERVIEW_VISIBLE = {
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

export function loadPrefs() {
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

export const state = {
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

export function savePrefs() {
  try {
    state.userPrefs.v = 2;
    localStorage.setItem(PREFS_KEY, JSON.stringify(state.userPrefs));
  } catch {
    // Ignore storage errors inside restricted iframes.
  }
}

export function normalizeOverviewPrefs(cfg) {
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

export function effectiveConfig() {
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

let toastTimer = null;
export function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
}

// Sync light/dark theme from Antigravity host CSS variables.
export function syncScheme() {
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

export function initThemeSync() {
  syncScheme();
  new MutationObserver(syncScheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style'],
  });
}
