import { formatAnalyzedLabel } from './i18n.js';
import { esc, fmtTokens, fmtUsd, modelColor } from './format.js';
import { $ } from './state.js';

export function measureSvgWidth(svg) {
  const parentW = svg.parentElement?.clientWidth || 0;
  const contentW = ($('content')?.clientWidth || 380) - 16;
  return Math.max(220, Math.round(parentW > 40 ? parentW : contentW));
}

export function renderTimeline(timeline, limit, warnPct, models, t, { onInspectStep } = {}) {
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
      if (pt && Number.isFinite(pt.stepIndex)) onInspectStep?.(pt.stepIndex);
    });
  });
}

export function renderUsageChart(buckets, t) {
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
