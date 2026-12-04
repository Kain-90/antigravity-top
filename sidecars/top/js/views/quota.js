import { I18N } from '../i18n.js';
import {
  esc,
  fmtUsd,
  fmtTime,
  fmtCountdown,
  fmtClockShort,
  paceLabel,
  quotaFillClass,
  shortGroupTitle,
  localBurnForGroup,
} from '../format.js';
import { $, state, effectiveConfig } from '../state.js';

export function renderBucketLane(bucket, cfg, t, showPace = false) {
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

export function renderQuotaRow(group, cfg, t) {
  const showPaceAlert = group.worstPace === 'fast' || group.worstPace === 'low' || group.worstPace === 'critical';
  const paceHtml = showPaceAlert
    ? `<span class="pace-pill ${esc(group.worstPace)}">${esc(paceLabel(group.worstPace, t))}</span>`
    : '';
  const size = 22;
  const center = 11;
  const radius = 8.8;
  const circ = 2 * Math.PI * radius;
  const cellsHtml = (group.buckets || []).slice(0, 2).map((b) => {
    const rem = Math.min(1, Math.max(0, b.remainingFraction ?? 0));
    const remPct = Math.round(rem * 100);
    const usedPct = Math.max(0, 100 - remPct);
    const cls = quotaFillClass(rem);
    const offset = circ * (1 - rem);
    const isEmpty = rem <= 0.001;
    const cdShort = b.resetTime
      ? fmtCountdown(b.resetTime, cfg.lang)
      : rem >= 0.999
        ? t.paceFull
        : t.quotaUsed(usedPct);
    const tip = b.resetTime
      ? `${group.name} (${b.windowType}): ${t.quotaRemaining(remPct)} · ${t.quotaResetIn(cdShort, fmtClockShort(b.resetTime))}`
      : `${group.name} (${b.windowType}): ${t.quotaRemaining(remPct)}`;
    return `
      <div class="q-ring-cell" role="img" aria-label="${esc(tip)}" title="${esc(tip)}">
        <svg class="q-ring-svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
          <circle class="q-ring-track" cx="${center}" cy="${center}" r="${radius}"/>
          ${isEmpty ? '' : `<circle class="q-ring-fill ${cls}" cx="${center}" cy="${center}" r="${radius}" transform="rotate(-90 ${center} ${center})" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>`}
        </svg>
        <div class="q-ring-meta">
          <div class="q-ring-top">
            <span class="q-ring-win">${esc(b.windowType)}</span>
            <span class="q-ring-pct ${cls}">${remPct}%</span>
          </div>
          <span class="q-ring-cd">${esc(cdShort)}</span>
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
      <div class="q-ring-grid">${cellsHtml}</div>
    </div>
  `;
}

export function renderQuota() {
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
