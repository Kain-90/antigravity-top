import { I18N } from './i18n.js';
import { esc } from './format.js';
import { $, state, effectiveConfig, normalizeOverviewPrefs, savePrefs } from './state.js';

export function renderOverviewOrderControl(cfg, t, { onRender } = {}) {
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
      onRender?.();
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
      onRender?.();
    });
  });
}

export function syncControls(cfg, { onRender } = {}) {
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
  renderOverviewOrderControl(cfg, t, { onRender });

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

export function closeDrawer() {
  if (!state.drawerOpen) return false;
  state.drawerOpen = false;
  $('drawer').classList.add('hidden');
  $('btn-customize').setAttribute('aria-expanded', 'false');
  return true;
}
