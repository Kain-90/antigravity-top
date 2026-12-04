import { formatAnalyzedLabel } from '../i18n.js';
import {
  esc,
  fmtTokens,
  fmtExact,
  fmtUsd,
  fmtBytes,
  fmtTime,
  modelColor,
  roleLabel,
} from '../format.js';
import { $, state, normalizeOverviewPrefs } from '../state.js';
import { renderTimeline } from '../charts.js';
import { openCategoryInspector, inspectStep } from './inspector.js';

export function buildBreakdownCats(breakdown, t) {
  const b = breakdown || {};
  return [
    { key: 'systemBaseline', name: t.catSys, val: b.systemBaseline || 0, color: 'var(--cw-cat-sys)' },
    { key: 'user', name: t.catUser, val: b.user || 0, color: 'var(--cw-cat-user)' },
    { key: 'tools', name: t.catTools, val: b.tools || 0, color: 'var(--cw-cat-tools)' },
    { key: 'assistant', name: t.catAsst, val: b.assistant || 0, color: 'var(--cw-cat-asst)' },
    { key: 'systemMessages', name: t.catMsg, val: b.systemMessages || 0, color: 'var(--cw-cat-msg)' },
  ];
}

export function renderBreakdownSegs(cats, denom, segClass, t) {
  return cats
    .filter((c) => c.val > 0)
    .map((c) => {
      const w = ((c.val / denom) * 100).toFixed(2);
      const title = `${c.name}: ${fmtExact(c.val)} · ${t.inspClickCatHint}`;
      return `<div class="${segClass} clickable" data-cat="${c.key}" role="button" tabindex="0" style="width:${w}%;background:${c.color}" title="${esc(title)}"></div>`;
    })
    .join('');
}

export function renderBreakdownLegend(cats, totalB, t) {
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

export function bindCategoryClicks(rootEl) {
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

export function renderContext(d, cfg, t) {
  const models = Array.isArray(d.models) && d.models.length
    ? d.models
    : (d.modelDisplay ? [{ index: 0, id: d.model, display: d.modelDisplay, calls: d.session?.apiCalls || 1, roles: [], isLatest: true }] : []);

  $('orch-badge').classList.toggle('hidden', !d.orchestratorMode);

  const limit = cfg.contextLimit === 'auto' ? d.modelLimit || 512_000 : Number(cfg.contextLimit) || d.modelLimit || 512_000;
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
    renderTimeline(d.timeline || [], limit, warnPct, models, t, { onInspectStep: inspectStep });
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
}
