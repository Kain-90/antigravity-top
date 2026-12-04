import { I18N } from '../i18n.js';
import { esc, fmtTokens, fmtExact, fmtTime } from '../format.js';
import { $, state, currentConv, effectiveConfig, showToast } from '../state.js';

export function inspKindMeta(item, t) {
  if (item.subKind === 'checkpoint') return { cls: 'checkpoint', text: t.inspKindCheckpoint };
  if (item.subKind === 'error') return { cls: 'error', text: t.inspKindError };
  if (item.kind === 'user') return { cls: 'user', text: t.inspKindUser };
  if (item.kind === 'assistant') return { cls: 'assistant', text: t.inspKindAssistant };
  if (item.kind === 'tool') return { cls: 'tool', text: t.inspKindTool };
  return { cls: 'system', text: t.inspKindSystem };
}

export async function copyTextToClipboard(text) {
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

export function buildCopyPayload(detail) {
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

export function getCachedStepDetail(rowId) {
  const conv = state.conv || currentConv();
  const insp = state.inspector;
  return (
    insp.detailCache.get(`${conv}:${rowId}:full`) ||
    insp.detailCache.get(`${conv}:${rowId}:default`) ||
    null
  );
}

export function renderStepDetailHtml(rowId, t) {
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

export function renderInspector() {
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

export async function fetchInspectorSteps({ append = false } = {}) {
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

export async function fetchStepDetail({ rowId = null, stepIndex = null, maxChars = 60000 } = {}) {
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

export async function openInspectorSheet({ kind = 'all', baselineFocused = false, stepIndex = null } = {}) {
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

export function closeInspectorSheet() {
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

export function openCategoryInspector(catKey) {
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

export async function inspectStep(stepIndex) {
  if (!Number.isFinite(stepIndex)) return;
  return openInspectorSheet({ kind: 'all', baselineFocused: false, stepIndex });
}

export function resetInspectorForConv() {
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
