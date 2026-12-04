import { I18N } from './js/i18n.js';
import {
  POLL_ACTIVE_MS,
  POLL_OVERVIEW_MS,
  POLL_USAGE_MS,
  POLL_QUOTA_MS,
  POLL_BG_MS,
  POLL_HIDDEN_MS,
  $,
  currentConv,
  state,
  savePrefs,
  normalizeOverviewPrefs,
  effectiveConfig,
  showToast,
  initThemeSync,
} from './js/state.js';
import { renderTimeline, renderUsageChart } from './js/charts.js';
import { syncControls, closeDrawer } from './js/settings.js';
import {
  renderInspector,
  fetchInspectorSteps,
  closeInspectorSheet,
  inspectStep,
  resetInspectorForConv,
} from './js/views/inspector.js';
import { renderQuota } from './js/views/quota.js';
import { renderUsage } from './js/views/usage.js';
import { renderContext } from './js/views/context.js';
import { syncCardLocations, renderOverview } from './js/views/overview.js';

initThemeSync();

function render() {
  const cfg = effectiveConfig();
  syncControls(cfg, { onRender: render });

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
  renderContext(d, cfg, t);
  renderInspector();
  renderOverview();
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
    resetInspectorForConv();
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
            ? state.data.modelLimit || 512_000
            : Number(cfg.contextLimit) || state.data.modelLimit || 512_000;
        const models = Array.isArray(state.data.models) ? state.data.models : [];
        renderTimeline(state.data.timeline || [], limit, Number(cfg.warnPct) || 70, models, t, { onInspectStep: inspectStep });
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
