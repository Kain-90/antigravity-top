import { I18N } from '../i18n.js';
import { esc, fmtTokens, fmtExact, fmtUsd } from '../format.js';
import { $, state, effectiveConfig, normalizeOverviewPrefs } from '../state.js';
import { renderQuotaRow } from './quota.js';
import {
  buildBreakdownCats,
  renderBreakdownSegs,
  bindCategoryClicks,
} from './context.js';

export const PINNABLE_IDS = [
  'ctx_timeline',
  'ctx_models',
  'ctx_consumers',
  'ledger_chart',
  'ledger_models',
  'ledger_convs',
];

export function syncCardLocations(cfg) {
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

export function renderOverview() {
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
    const limit = cfg.contextLimit === 'auto' ? d.modelLimit || 512_000 : Number(cfg.contextLimit) || d.modelLimit || 512_000;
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
    const shortCatMap = {
      systemBaseline: t.catSysShort,
      user: t.catUserShort,
      tools: t.catToolsShort,
      assistant: t.catAsstShort,
      systemMessages: t.catMsgShort,
    };
    const inlineLegendHtml = cats
      .filter((c) => c.val > 0)
      .map((c) => {
        const pct = Math.round((c.val / totalB) * 100);
        const shortName = shortCatMap[c.key] || c.name;
        return `
          <span class="ov-leg-chip clickable" data-cat="${c.key}" role="button" tabindex="0" title="${esc(c.name)}: ${esc(fmtExact(c.val))} · ${esc(t.inspClickCatHint)}">
            <span class="legend-dot" style="background:${c.color}"></span>
            <span class="ov-leg-name">${esc(shortName)}</span>
            <span class="ov-leg-pct">${pct}%</span>
          </span>
        `;
      })
      .join('');

    const usedPrefix = d.current.isEstimated ? '~' : '';
    const usedTitle = d.current.isEstimated
      ? `${fmtExact(used)} tokens · ${t.postCompactEstTip}`
      : `${fmtExact(used)} tokens`;

    const hitPct = Math.round((d.current.cacheHitRate || 0) * 100);
    $('ov-ctx-body').innerHTML = `
      <div class="ov-ctx-row">
        <div class="ov-ctx-nums" title="${esc(usedTitle)}">${usedPrefix}${esc(fmtTokens(used))} <span class="hero-sep">/ ${esc(fmtTokens(limit))}</span></div>
        ${rightPctHtml}
      </div>
      <div class="ov-ctx-bar" role="img" aria-label="${esc(t.secBreakdown)}">${segsHtml}</div>
      <div class="ov-ctx-legend-inline">${inlineLegendHtml}</div>
      <div class="ov-ctx-sub">
        <span title="${esc(t.kpiCache)}">${esc(t.ovCacheShort(hitPct))}</span>
        <span>·</span>
        <span title="${esc(t.kpiDelta)}">${esc(ldStr)}</span>
        <span>·</span>
        <span title="${esc(t.costEst)}">${esc(fmtUsd(d.session.costUsd))}</span>
      </div>
    `;
    bindCategoryClicks($('ov-ctx-body'));
  }

  // 3. 5h / 7d Local Burn Cards (Compact Borderless Split)
  const w5 = u?.windows?.['5h'];
  const w7 = u?.windows?.['7d'];
  const w5Tok = w5 ? `${t.callsUnit(w5.calls)} · ${t.convsUnit(w5.conversations)}` : '—';
  const w5Sub = w5
    ? `${t.ovCacheShort(Math.round((w5.cacheHitRate || 0) * 100))} · ${t.ovSavedShort(fmtUsd(w5.cacheSavedUsd))}`
    : '—';
  const w7Tok = w7 ? `${t.callsUnit(w7.calls)} · ${t.convsUnit(w7.conversations)}` : '—';
  const w7Sub = w7
    ? `${t.ovCacheShort(Math.round((w7.cacheHitRate || 0) * 100))} · ${t.ovSavedShort(fmtUsd(w7.cacheSavedUsd))}`
    : '—';
  $('ov-burn-grid').innerHTML = `
    <div class="burn-mini">
      <div class="burn-mini-head">
        <span class="kpi-label">${esc(t.ovBurn5h)}</span>
        <span class="burn-mini-val">${esc(w5 ? fmtUsd(w5.costUsd) : '$0.00')}</span>
      </div>
      <div class="burn-mini-tok">${esc(w5Tok)}</div>
      <div class="burn-mini-sub">${esc(w5Sub)}</div>
    </div>
    <div class="burn-mini">
      <div class="burn-mini-head">
        <span class="kpi-label">${esc(t.ovBurn7d)}</span>
        <span class="burn-mini-val">${esc(w7 ? fmtUsd(w7.costUsd) : '$0.00')}</span>
      </div>
      <div class="burn-mini-tok">${esc(w7Tok)}</div>
      <div class="burn-mini-sub">${esc(w7Sub)}</div>
    </div>
  `;
}
