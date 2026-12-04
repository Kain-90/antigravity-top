import { I18N } from '../i18n.js';
import { esc, fmtTokens, fmtUsd, modelColor } from '../format.js';
import { $, state, effectiveConfig, showToast } from '../state.js';
import { renderUsageChart } from '../charts.js';

export function renderUsage() {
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
