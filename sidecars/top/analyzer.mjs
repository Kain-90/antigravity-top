/**
 * antigravity-top transcript analyzer for Antigravity conversations.
 * Pure Node ESM module (no external or sidecar_sdk dependencies).
 */
import { basename } from 'node:path';

const CJK_RE = /[\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af]/g;

/**
 * Standard 2026 API pricing table in USD per 1M tokens.
 */
export function getModelPricing(model) {
  const m = String(model || '').toLowerCase();
  if (m.includes('neon')) return { input: 3.0, cacheRead: 0.15, cacheWrite: 3.0, output: 15.0, isFallback: false };
  if (m.includes('carbon') || m.includes('argon')) return { input: 2.0, cacheRead: 0.1, cacheWrite: 2.0, output: 10.0, isFallback: false };
  if (m.includes('hydrogen')) return { input: 1.5, cacheRead: 0.075, cacheWrite: 1.5, output: 7.5, isFallback: false };
  if (m.includes('flash-lite')) return { input: 0.25, cacheRead: 0.025, cacheWrite: 0.25, output: 1.5, isFallback: false };
  if (m.includes('flash')) return { input: 0.75, cacheRead: 0.075, cacheWrite: 0.75, output: 3.75, isFallback: false };
  if (m.startsWith('gemini-') && m.includes('pro')) return { input: 2.0, cacheRead: 0.2, cacheWrite: 2.0, output: 12.0, isFallback: false };
  if (m.includes('claude-opus-5')) return { input: 4.0, cacheRead: 0.2, cacheWrite: 5.0, output: 20.0, isFallback: false };
  if (m.includes('claude-sonnet-5')) return { input: 2.0, cacheRead: 0.1, cacheWrite: 2.5, output: 10.0, isFallback: false };
  if (m.includes('claude-opus-4-5') || m.includes('claude-opus-4.5') || m.includes('claude-opus-4-6') || m.includes('claude-opus-4.6')) {
    return { input: 5.0, cacheRead: 0.5, cacheWrite: 6.25, output: 25.0, isFallback: false };
  }
  if (m.includes('claude-opus')) return { input: 15.0, cacheRead: 1.5, cacheWrite: 18.75, output: 75.0, isFallback: false };
  if (m.includes('claude-sonnet')) return { input: 3.0, cacheRead: 0.3, cacheWrite: 3.75, output: 15.0, isFallback: false };
  if (m.includes('claude-haiku')) return { input: 0.8, cacheRead: 0.08, cacheWrite: 1.0, output: 4.0, isFallback: false };
  if (m.includes('gpt-oss')) return { input: 0.25, cacheRead: 0.025, cacheWrite: 0.25, output: 0.75, isFallback: false };
  if (m.startsWith('gpt-5')) return { input: 1.25, cacheRead: 0.125, cacheWrite: 1.25, output: 10.0, isFallback: false };
  if (m.startsWith('gpt-4.1')) return { input: 2.0, cacheRead: 0.5, cacheWrite: 2.0, output: 8.0, isFallback: false };
  if (m.startsWith('gpt-4o')) return { input: 2.5, cacheRead: 1.25, cacheWrite: 2.5, output: 10.0, isFallback: false };
  return { input: 1.5, cacheRead: 0.1, cacheWrite: 1.5, output: 7.5, isFallback: true };
}

/**
 * Compute estimated API cost and prompt-cache savings in USD for a token tuple.
 */
export function calculateTokenCost(model, { uncachedInput = 0, cacheRead = 0, cacheCreation = 0, output = 0 } = {}) {
  const p = getModelPricing(model);
  const inputCostUsd = (uncachedInput * p.input) / 1_000_000;
  const cacheCostUsd = (cacheRead * p.cacheRead + cacheCreation * p.cacheWrite) / 1_000_000;
  const outputCostUsd = (output * p.output) / 1_000_000;
  const costUsd = inputCostUsd + cacheCostUsd + outputCostUsd;
  const cacheSavedUsd = (cacheRead * Math.max(0, p.input - p.cacheRead)) / 1_000_000;
  return { costUsd, inputCostUsd, cacheCostUsd, outputCostUsd, cacheSavedUsd, pricing: p };
}

/**
 * Estimate token count for a text string using a lightweight CJK-aware heuristic.
 * Used only to proportionally split exact API-reported per-step deltas.
 */
export function estimateTokens(text) {
  if (typeof text !== 'string' || !text) return 0;
  const cjkMatches = text.match(CJK_RE);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const otherCount = Math.max(0, text.length - cjkCount);
  return Math.max(1, Math.round(cjkCount * 0.7 + otherCount * 0.27));
}

/**
 * Determine context window token limit from an Antigravity model ID,
 * preferring live server-reported overrides when available.
 */
export function detectModelLimit(model, overrides = null) {
  const m = String(model || '').toLowerCase();
  if (overrides && m) {
    const ov = Number(overrides[m]);
    if (Number.isFinite(ov) && ov >= 1000) return Math.round(ov);
  }
  if (!m) return 512_000;
  if (m.includes('gemini-1.5-pro')) return 2_000_000;
  if (m.startsWith('gemini-')) return 512_000;
  if (m.startsWith('claude-')) return m.includes('1m') ? 1_000_000 : 200_000;
  if (m.startsWith('gpt-4.1') || m.startsWith('gpt-5')) return 1_000_000;
  if (m.startsWith('gpt-4o')) return 128_000;
  if (/^o[134](?:-|$)/.test(m)) return 200_000;
  return 512_000;
}

/**
 * Extract server-reported per-model context limits from GetUserStatus `clientModelConfigs`.
 */
export function extractModelContextLimits(userStatusRaw) {
  const configs = userStatusRaw?.userStatus?.cascadeModelConfigData?.clientModelConfigs;
  if (!Array.isArray(configs)) return {};
  const fields = [
    'maxContextTokens',
    'contextWindowTokens',
    'contextWindow',
    'contextLength',
    'maxInputTokens',
    'tokenLimit',
    'maxTokens',
  ];
  const limits = {};
  for (const c of configs) {
    if (!c || typeof c !== 'object') continue;
    const modelId = String(c.modelId || c.modelOrAlias?.model || '').trim().toLowerCase();
    if (!modelId) continue;
    const sources = [c, c.limits, c.capabilities];
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      let found = 0;
      for (const field of fields) {
        const val = Number(src[field]);
        if (Number.isFinite(val) && val >= 1000) {
          found = Math.round(val);
          break;
        }
      }
      if (found > 0) {
        limits[modelId] = found;
        break;
      }
    }
  }
  return limits;
}

/**
 * Format a raw model identifier into a readable display label.
 */
export function formatModelName(model) {
  const raw = String(model || '').trim();
  if (!raw) return 'Unknown Model';
  const lower = raw.toLowerCase();

  // Handle Gemini variants cleanly (e.g. gemini-4-neon-high -> Gemini 4 Neon (High))
  if (lower.startsWith('gemini-')) {
    const parts = raw.split('-');
    const effort = ['low', 'medium', 'high', 'minimal'].includes(parts[parts.length - 1]?.toLowerCase())
      ? parts.pop()
      : null;
    const head = parts
      .map((p) => (/^\d+(?:\.\d+)?$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()))
      .join(' ');
    return effort ? `${head} (${effort.charAt(0).toUpperCase() + effort.slice(1).toLowerCase()})` : head;
  }

  // Handle Claude variants (e.g. claude-sonnet-4-5 -> Claude Sonnet 4.5)
  if (lower.startsWith('claude-')) {
    const tokens = raw.split('-');
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const cur = tokens[i];
      const next = tokens[i + 1];
      if (/^\d+$/.test(cur) && /^\d+$/.test(next || '')) {
        out.push(`${cur}.${next}`);
        i++;
      } else {
        out.push(cur.charAt(0).toUpperCase() + cur.slice(1).toLowerCase());
      }
    }
    return out.join(' ');
  }

  return raw
    .split(/[-_]+/)
    .filter(Boolean)
    .map((p) => (/^\d+(?:\.\d+)?$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

function unquote(v) {
  if (typeof v !== 'string') return v == null ? '' : String(v);
  const s = v.trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    try {
      return String(JSON.parse(s));
    } catch {
      return s.slice(1, -1);
    }
  }
  return s;
}

function oneLine(s, maxLen = 72) {
  const out = String(s || '').replace(/\s+/g, ' ').trim();
  return out.length > maxLen ? `${out.slice(0, maxLen - 1).trimEnd()}…` : out;
}

/**
 * Produce a concise human-readable description for a tool call.
 */
export function describeToolCall(tc) {
  const name = tc?.name || '';
  if (!name) return '';
  const args = tc.args && typeof tc.args === 'object' ? tc.args : {};
  const summary = unquote(args.toolSummary) || unquote(args.toolAction);
  if (summary) return oneLine(summary);
  const path = unquote(args.Path || args.AbsolutePath || args.TargetFile);
  if (path) {
    const verb = { read_file: 'Read', write_file: 'Write', edit_file: 'Edit' }[name];
    if (verb) return `${verb} ${basename(path)}`;
  }
  if ((name === 'code_search' || name === 'grep_search' || name === 'search_web') && (args.Query || args.query)) {
    return oneLine(`Search ${unquote(args.Query || args.query)}`);
  }
  return name;
}

function stepTextWeight(step) {
  if (!step || typeof step !== 'object') return 1;
  let len = 0;
  if (typeof step.content === 'string') len += estimateTokens(step.content);
  if (typeof step.thinking === 'string') len += Math.round(estimateTokens(step.thinking) * 0.25);
  if (Array.isArray(step.tool_calls)) {
    for (const tc of step.tool_calls) {
      len += estimateTokens(JSON.stringify(tc || {}));
    }
  }
  return Math.max(1, len);
}

/**
 * Proportionally distribute `amount` (integer >= 0) across items with positive `weight`.
 * Ensures exact integer sum === amount.
 */
function distributeIntegers(items, amount) {
  if (amount <= 0 || !items.length) return items.map(() => 0);
  const weights = items.map((it) => Math.max(1, Number(it.weight) || 1));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const shares = weights.map((w) => Math.floor((amount * w) / totalWeight));
  let remainder = amount - shares.reduce((a, b) => a + b, 0);
  if (remainder > 0) {
    const order = weights
      .map((w, idx) => ({ w, idx }))
      .sort((a, b) => b.w - a.w);
    for (let i = 0; remainder > 0; i = (i + 1) % order.length) {
      shares[order[i].idx] += 1;
      remainder -= 1;
    }
  }
  return shares;
}

/**
 * Reconcile breakdown buckets so all values are non-negative integers summing to `targetTotal`.
 */
function reconcileBreakdown(buckets, targetTotal) {
  const keys = ['systemBaseline', 'user', 'tools', 'assistant', 'systemMessages'];
  const target = Math.max(0, Math.round(targetTotal || 0));
  for (const k of keys) {
    buckets[k] = Math.max(0, Math.round(buckets[k] || 0));
  }
  let sum = keys.reduce((acc, k) => acc + buckets[k], 0);
  if (sum === target) return;

  if (sum === 0) {
    buckets.systemBaseline = target;
    return;
  }

  // Scale non-baseline buckets first when shrinking; adjust largest bucket for exact integer match.
  const ratio = target / sum;
  for (const k of keys) {
    buckets[k] = Math.max(0, Math.floor(buckets[k] * ratio));
  }
  sum = keys.reduce((acc, k) => acc + buckets[k], 0);
  let diff = target - sum;
  if (diff !== 0) {
    const ranked = [...keys].sort((a, b) => buckets[b] - buckets[a]);
    for (const k of ranked) {
      if (diff === 0) break;
      if (diff > 0) {
        buckets[k] += diff;
        diff = 0;
      } else {
        const take = Math.min(buckets[k], -diff);
        buckets[k] -= take;
        diff += take;
      }
    }
  }
}

/**
 * Parse and analyze raw `transcript.jsonl` text into structured context window telemetry.
 */
export function analyzeTranscriptText(text, meta = {}) {
  const raw = typeof text === 'string' ? text : '';
  const transcriptBytes = Number.isFinite(meta.bytes) ? meta.bytes : Buffer.byteLength(raw, 'utf-8');
  const lines = raw.split('\n');
  const steps = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const obj = JSON.parse(line);
      if (obj && typeof obj === 'object') steps.push(obj);
    } catch {
      // Ignore torn final line while transcript is actively streaming.
    }
  }

  let userTurns = 0;
  let totalToolCalls = 0;
  let startedAt = null;
  let updatedAt = null;

  for (const s of steps) {
    if (s.created_at) {
      if (!startedAt) startedAt = s.created_at;
      updatedAt = s.created_at;
    }
    if (s.type === 'USER_INPUT') userTurns += 1;
    if (s.type === 'PLANNER_RESPONSE' && Array.isArray(s.tool_calls)) {
      totalToolCalls += s.tool_calls.length;
    }
  }

  const buckets = {
    systemBaseline: 0,
    user: 0,
    tools: 0,
    assistant: 0,
    systemMessages: 0,
  };
  const toolTotals = new Map(); // toolName -> { name, count, tokens }
  const modelStats = new Map(); // modelId -> stats
  const consumers = [];
  const timeline = [];
  const compactions = [];

  let latestModel = '';
  let apiCalls = 0;
  let totalUncachedInput = 0;
  let totalCacheRead = 0;
  let totalCacheCreation = 0;
  let totalOutput = 0;
  let totalCostUsd = 0;
  let totalCacheSavedUsd = 0;

  let sawExitPlan = false;
  let sawEnterPlan = false;
  let plannerModelId = '';

  let prevPromptTokens = null;
  let prevPlannerIdx = -1;
  let latestPoint = null;
  let pendingCheckpoint = null;

  for (let idx = 0; idx < steps.length; idx++) {
    const step = steps[idx];
    if (step.type === 'CHECKPOINT') {
      const hasInput = typeof step.input_tokens === 'number' && Number.isFinite(step.input_tokens);
      const hasCache = typeof step.cache_read_tokens === 'number' && Number.isFinite(step.cache_read_tokens);
      if (hasInput || hasCache) {
        const stepModel = typeof step.model === 'string' && step.model ? step.model : latestModel || 'unknown';
        if (typeof step.model === 'string' && step.model) latestModel = step.model;
        let ms = modelStats.get(stepModel);
        if (!ms) {
          ms = {
            index: modelStats.size,
            id: stepModel,
            display: formatModelName(stepModel),
            limit: detectModelLimit(stepModel),
            pricing: getModelPricing(stepModel),
            calls: 0,
            roles: new Set(),
            totalUncachedInput: 0,
            totalCacheRead: 0,
            totalCacheCreation: 0,
            totalOutput: 0,
            costUsd: 0,
            cacheSavedUsd: 0,
            lastPromptTokens: 0,
            lastCallIndex: 0,
          };
          modelStats.set(stepModel, ms);
        }
        const uncachedInput = Math.max(0, Number(step.input_tokens) || 0);
        const cacheRead = Math.max(0, Number(step.cache_read_tokens) || 0);
        const cacheCreation = Math.max(0, Number(step.cache_creation_tokens) || 0);
        const outputTokens = Math.max(0, Number(step.output_tokens) || 0);
        const stepCost = calculateTokenCost(stepModel, {
          uncachedInput,
          cacheRead,
          cacheCreation,
          output: outputTokens,
        });
        totalUncachedInput += uncachedInput;
        totalCacheRead += cacheRead;
        totalCacheCreation += cacheCreation;
        totalOutput += outputTokens;
        totalCostUsd += stepCost.costUsd;
        totalCacheSavedUsd += stepCost.cacheSavedUsd;

        ms.totalUncachedInput += uncachedInput;
        ms.totalCacheRead += cacheRead;
        ms.totalCacheCreation += cacheCreation;
        ms.totalOutput += outputTokens;
        ms.costUsd += stepCost.costUsd;
        ms.cacheSavedUsd += stepCost.cacheSavedUsd;
      }
      const cpOutputTokens = Math.max(0, Number(step.output_tokens) || 0);
      const cpSummaryTokens = cpOutputTokens > 0 ? cpOutputTokens : estimateTokens(step.content || '');
      if (prevPromptTokens !== null) {
        pendingCheckpoint = {
          idx,
          stepIndex: Number.isFinite(step.step_index) ? step.step_index : idx,
          createdAt: step.created_at || null,
          summaryTokens: cpSummaryTokens,
          beforeTokens: pendingCheckpoint ? pendingCheckpoint.beforeTokens : prevPromptTokens,
        };
      }
      continue;
    }
    if (step.type !== 'PLANNER_RESPONSE') continue;

    const hasInput = typeof step.input_tokens === 'number' && Number.isFinite(step.input_tokens);
    const hasCache = typeof step.cache_read_tokens === 'number' && Number.isFinite(step.cache_read_tokens);
    if (!hasInput && !hasCache) continue;

    apiCalls += 1;
    const stepModel = typeof step.model === 'string' && step.model ? step.model : latestModel || 'unknown';
    if (typeof step.model === 'string' && step.model) latestModel = step.model;

    let ms = modelStats.get(stepModel);
    if (!ms) {
      ms = {
        index: modelStats.size,
        id: stepModel,
        display: formatModelName(stepModel),
        limit: detectModelLimit(stepModel),
        pricing: getModelPricing(stepModel),
        calls: 0,
        roles: new Set(),
        totalUncachedInput: 0,
        totalCacheRead: 0,
        totalCacheCreation: 0,
        totalOutput: 0,
        costUsd: 0,
        cacheSavedUsd: 0,
        lastPromptTokens: 0,
        lastCallIndex: 0,
      };
      modelStats.set(stepModel, ms);
    }

    const uncachedInput = Math.max(0, Number(step.input_tokens) || 0);
    const cacheRead = Math.max(0, Number(step.cache_read_tokens) || 0);
    const cacheCreation = Math.max(0, Number(step.cache_creation_tokens) || 0);
    const outputTokens = Math.max(0, Number(step.output_tokens) || 0);
    const promptTokens = uncachedInput + cacheRead + cacheCreation;
    const cacheHitRate = promptTokens > 0 ? cacheRead / promptTokens : 0;
    const stepCost = calculateTokenCost(stepModel, {
      uncachedInput,
      cacheRead,
      cacheCreation,
      output: outputTokens,
    });

    totalUncachedInput += uncachedInput;
    totalCacheRead += cacheRead;
    totalCacheCreation += cacheCreation;
    totalOutput += outputTokens;
    totalCostUsd += stepCost.costUsd;
    totalCacheSavedUsd += stepCost.cacheSavedUsd;

    ms.calls += 1;
    ms.totalUncachedInput += uncachedInput;
    ms.totalCacheRead += cacheRead;
    ms.totalCacheCreation += cacheCreation;
    ms.totalOutput += outputTokens;
    ms.costUsd += stepCost.costUsd;
    ms.cacheSavedUsd += stepCost.cacheSavedUsd;
    ms.lastPromptTokens = promptTokens;
    ms.lastCallIndex = apiCalls;

    const delta = prevPromptTokens === null ? promptTokens : promptTokens - prevPromptTokens;
    let compacted = false;
    let savedTokens = 0;

    // Detect compaction when prompt size drops >20% between consecutive API calls or after a CHECKPOINT.
    const droppedEnough = prevPromptTokens !== null && prevPromptTokens > 0 && promptTokens < prevPromptTokens * 0.8;
    if (droppedEnough || (pendingCheckpoint !== null && prevPromptTokens !== null)) {
      compacted = true;
      const beforeCompaction = pendingCheckpoint ? pendingCheckpoint.beforeTokens : prevPromptTokens;
      savedTokens = Math.max(0, beforeCompaction - promptTokens);
      compactions.push({
        callIndex: apiCalls,
        stepIndex: Number.isFinite(step.step_index) ? step.step_index : idx,
        before: beforeCompaction,
        after: promptTokens,
        saved: savedTokens,
        createdAt: step.created_at || null,
      });
      pendingCheckpoint = null;

      // Clear pre-compaction consumer and tool tallies so post-compaction shares stay within active window.
      consumers.length = 0;
      toolTotals.clear();

      // Scale prior non-baseline buckets proportionally to reflect compacted history.
      const nonBaseline = buckets.user + buckets.tools + buckets.assistant + buckets.systemMessages;
      const targetNonBaseline = Math.max(0, promptTokens - buckets.systemBaseline);
      if (nonBaseline > 0 && targetNonBaseline >= 0) {
        const scale = Math.min(1, targetNonBaseline / nonBaseline);
        buckets.user = Math.round(buckets.user * scale);
        buckets.tools = Math.round(buckets.tools * scale);
        buckets.assistant = Math.round(buckets.assistant * scale);
        buckets.systemMessages = Math.round(buckets.systemMessages * scale);
      }
      reconcileBreakdown(buckets, promptTokens);
    } else if (prevPromptTokens === null) {
      // First API call: estimate initial user input (capped at 50%), remainder is system baseline.
      let userEst = 0;
      for (let j = 0; j < idx; j++) {
        if (steps[j].type === 'USER_INPUT') userEst += stepTextWeight(steps[j]);
      }
      const cappedUser = Math.min(Math.floor(promptTokens * 0.5), userEst);
      buckets.user += cappedUser;
      buckets.systemBaseline += Math.max(0, promptTokens - cappedUser);
      if (cappedUser > 0) {
        consumers.push({
          stepIndex: 0,
          kind: 'user',
          toolName: '',
          label: '',
          labelKey: 'initial_user',
          tokens: cappedUser,
        });
      }
      reconcileBreakdown(buckets, promptTokens);
    } else if (delta > 0) {
      // Attribute positive growth across steps since the previous PLANNER_RESPONSE.
      const prevPlanner = prevPlannerIdx >= 0 ? steps[prevPlannerIdx] : null;
      const prevCalls = Array.isArray(prevPlanner?.tool_calls) ? prevPlanner.tool_calls : [];
      const items = [];

      if (prevPlanner) {
        const assistantWeight =
          (typeof prevPlanner.content === 'string' ? estimateTokens(prevPlanner.content) : 0) +
          prevCalls.reduce((acc, tc) => acc + estimateTokens(JSON.stringify(tc || {})), 0);
        if (assistantWeight > 0) {
          items.push({
            bucket: 'assistant',
            kind: 'assistant',
            toolName: '',
            stepIndex: Number.isFinite(prevPlanner.step_index) ? prevPlanner.step_index : prevPlannerIdx,
            label: '',
            labelKey: prevCalls.length ? 'assistant_tools' : 'assistant_reply',
            labelCount: prevCalls.length,
            weight: Math.max(1, assistantWeight),
          });
        }
      }

      let toolCursor = 0;
      for (let j = prevPlannerIdx + 1; j < idx; j++) {
        const mid = steps[j];
        const midIdx = Number.isFinite(mid.step_index) ? mid.step_index : j;
        if (mid.type === 'USER_INPUT') {
          items.push({
            bucket: 'user',
            kind: 'user',
            toolName: '',
            stepIndex: midIdx,
            label: '',
            labelKey: 'user_msg',
            weight: stepTextWeight(mid),
          });
        } else if (mid.type === 'GENERIC') {
          const tc = prevCalls[toolCursor] || null;
          toolCursor += 1;
          const toolName = tc?.name || 'tool_result';
          const desc = describeToolCall(tc);
          items.push({
            bucket: 'tools',
            kind: 'tool',
            toolName,
            stepIndex: midIdx,
            label: desc || '',
            labelKey: desc ? '' : 'tool_output',
            weight: stepTextWeight(mid),
          });
        } else if (mid.type === 'SYSTEM_MESSAGE') {
          items.push({
            bucket: 'systemMessages',
            kind: 'system',
            toolName: '',
            stepIndex: midIdx,
            label: '',
            labelKey: 'runtime_msg',
            weight: stepTextWeight(mid),
          });
        }
      }

      if (!items.length) {
        items.push({
          bucket: 'assistant',
          kind: 'assistant',
          toolName: '',
          stepIndex: Number.isFinite(step.step_index) ? step.step_index : idx,
          label: '',
          labelKey: 'step_fallback',
          weight: 1,
        });
      }

      const shares = distributeIntegers(items, delta);
      for (let k = 0; k < items.length; k++) {
        const it = items[k];
        const tok = shares[k];
        buckets[it.bucket] += tok;
        if (it.kind === 'tool' && it.toolName) {
          const cur = toolTotals.get(it.toolName) || { name: it.toolName, count: 0, tokens: 0 };
          cur.count += 1;
          cur.tokens += tok;
          toolTotals.set(it.toolName, cur);
        }
        if (tok > 0) {
          consumers.push({
            stepIndex: it.stepIndex,
            kind: it.kind,
            toolName: it.toolName,
            label: it.label,
            labelKey: it.labelKey,
            ...(it.labelCount !== undefined ? { labelCount: it.labelCount } : {}),
            tokens: tok,
          });
        }
      }
      reconcileBreakdown(buckets, promptTokens);
    } else {
      // Zero or small negative delta without triggering compaction threshold.
      reconcileBreakdown(buckets, promptTokens);
    }

    const stepCalls = Array.isArray(step.tool_calls) ? step.tool_calls : [];
    const stepHasExitPlan = stepCalls.some((tc) => tc?.name === 'exit_plan_mode');
    const stepHasEnterPlan = stepCalls.some((tc) => tc?.name === 'enter_plan_mode');
    if (stepHasExitPlan) {
      ms.roles.add('planner');
      sawExitPlan = true;
      plannerModelId = stepModel;
    } else if (sawExitPlan && (stepModel !== plannerModelId || stepHasEnterPlan)) {
      ms.roles.add('executor');
    }
    if (stepHasEnterPlan) sawEnterPlan = true;

    const callTools = stepCalls.map((tc) => describeToolCall(tc)).filter(Boolean);
    const pointLabel = callTools.length
      ? callTools.slice(0, 2).join(', ') + (callTools.length > 2 ? ` +${callTools.length - 2}` : '')
      : '';
    const pointLabelKey = callTools.length ? '' : (apiCalls === 1 ? 'initial_request' : 'text_response');

    latestPoint = {
      callIndex: apiCalls,
      stepIndex: Number.isFinite(step.step_index) ? step.step_index : idx,
      createdAt: step.created_at || null,
      model: stepModel,
      modelDisplay: ms.display,
      modelIndex: ms.index,
      promptTokens,
      uncachedInput,
      cacheRead,
      cacheCreation,
      outputTokens,
      delta,
      cacheHitRate,
      compacted,
      savedTokens,
      label: pointLabel,
      labelKey: pointLabelKey,
      tools: callTools,
    };
    timeline.push(latestPoint);

    prevPromptTokens = promptTokens;
    prevPlannerIdx = idx;
  }

  let trailingStartIdx = prevPlannerIdx + 1;
  let trailingBaseOutput = latestPoint ? latestPoint.outputTokens : 0;

  if (pendingCheckpoint && latestPoint) {
    const summaryTokens = Math.max(0, pendingCheckpoint.summaryTokens);
    const estimatedPrompt = Math.max(summaryTokens, buckets.systemBaseline + summaryTokens);
    const beforeTokens = pendingCheckpoint.beforeTokens;
    const savedTokens = Math.max(0, beforeTokens - estimatedPrompt);

    consumers.length = 0;
    toolTotals.clear();
    buckets.user = 0;
    buckets.tools = 0;
    buckets.assistant = 0;
    buckets.systemMessages = summaryTokens;
    reconcileBreakdown(buckets, estimatedPrompt);

    if (summaryTokens > 0) {
      consumers.push({
        stepIndex: pendingCheckpoint.stepIndex,
        kind: 'system',
        toolName: '',
        label: '',
        labelKey: 'compaction_summary',
        tokens: summaryTokens,
      });
    }

    compactions.push({
      callIndex: apiCalls,
      stepIndex: pendingCheckpoint.stepIndex,
      before: beforeTokens,
      after: estimatedPrompt,
      saved: savedTokens,
      createdAt: pendingCheckpoint.createdAt,
      estimated: true,
    });

    const latestMs = modelStats.get(latestModel);
    latestPoint = {
      callIndex: apiCalls,
      stepIndex: pendingCheckpoint.stepIndex,
      createdAt: pendingCheckpoint.createdAt || latestPoint.createdAt,
      model: latestModel,
      modelDisplay: latestMs?.display || formatModelName(latestModel),
      modelIndex: latestMs?.index ?? 0,
      promptTokens: estimatedPrompt,
      uncachedInput: estimatedPrompt,
      cacheRead: 0,
      cacheCreation: 0,
      outputTokens: 0,
      delta: estimatedPrompt - beforeTokens,
      cacheHitRate: 0,
      compacted: true,
      savedTokens,
      estimated: true,
      label: '',
      labelKey: 'compaction_summary',
      tools: [],
    };
    timeline.push(latestPoint);
    trailingStartIdx = pendingCheckpoint.idx + 1;
    trailingBaseOutput = 0;
  }

  const ACTIVE_STALE_MS = 3 * 60 * 1000;

  function isConversationActive(allSteps, mtimeMs = 0, now = Date.now()) {
    if (!allSteps.length) return false;
    const last = allSteps[allSteps.length - 1];
    if (last?.type === 'PLANNER_RESPONSE' && (!Array.isArray(last.tool_calls) || last.tool_calls.length === 0)) {
      return false;
    }
    if (last?.type === 'CHECKPOINT' && last?.status !== 'RUNNING') return false;
    if (last?.type === 'ERROR_MESSAGE') return false;
    if (mtimeMs > 0 && now - mtimeMs > ACTIVE_STALE_MS) return false;
    return true;
  }

  const isActive = isConversationActive(steps, Number(meta.mtime) || 0);

  if (!latestPoint) {
    return {
      hasData: false,
      isActive,
      model: latestModel,
      modelDisplay: formatModelName(latestModel),
      modelLimit: detectModelLimit(latestModel),
      orchestratorMode: false,
      models: [],
      current: {
        promptTokens: 0,
        uncachedInput: 0,
        cacheRead: 0,
        cacheCreation: 0,
        outputTokens: 0,
        nextTurnEstimate: 0,
        cacheHitRate: 0,
        lastDelta: 0,
        lastUpdatedAt: updatedAt,
        isEstimated: false,
      },
      session: {
        apiCalls: 0,
        userTurns,
        toolCalls: totalToolCalls,
        totalSteps: steps.length,
        totalUncachedInput: 0,
        totalCacheRead: 0,
        totalCacheCreation: 0,
        totalOutput: 0,
        costUsd: 0,
        cacheSavedUsd: 0,
        overallCacheHitRate: 0,
        startedAt,
        updatedAt,
        compactionCount: 0,
        transcriptBytes,
      },
      breakdown: { systemBaseline: 0, user: 0, tools: 0, assistant: 0, systemMessages: 0 },
      toolBreakdown: [],
      timeline: [],
      compactions: [],
      topConsumers: [],
    };
  }

  // Estimate trailing output/tool results emitted after the latest PLANNER_RESPONSE or CHECKPOINT.
  let trailingTokens = trailingBaseOutput;
  for (let j = trailingStartIdx; j < steps.length; j++) {
    const s = steps[j];
    if (s.type === 'USER_INPUT' || s.type === 'GENERIC' || s.type === 'SYSTEM_MESSAGE') {
      trailingTokens += stepTextWeight(s);
    }
  }
  const nextTurnEstimate = latestPoint.promptTokens + Math.max(0, trailingTokens);

  const totalPromptAcrossSession = totalUncachedInput + totalCacheRead + totalCacheCreation;
  const overallCacheHitRate = totalPromptAcrossSession > 0 ? totalCacheRead / totalPromptAcrossSession : 0;

  const toolBreakdown = [...toolTotals.values()]
    .sort((a, b) => b.tokens - a.tokens || b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 12);

  const topConsumers = consumers
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 10)
    .map((c) => ({
      ...c,
      share: latestPoint.promptTokens > 0 ? c.tokens / latestPoint.promptTokens : 0,
    }));

  const models = [...modelStats.values()].map((m) => {
    const totalIn = m.totalUncachedInput + m.totalCacheRead + m.totalCacheCreation;
    return {
      index: m.index,
      id: m.id,
      display: m.display,
      limit: m.limit,
      pricing: m.pricing,
      calls: m.calls,
      roles: [...m.roles],
      totalUncachedInput: m.totalUncachedInput,
      totalCacheRead: m.totalCacheRead,
      totalCacheCreation: m.totalCacheCreation,
      totalOutput: m.totalOutput,
      costUsd: m.costUsd,
      cacheSavedUsd: m.cacheSavedUsd,
      cacheHitRate: totalIn > 0 ? m.totalCacheRead / totalIn : 0,
      lastPromptTokens: m.lastPromptTokens,
      lastCallIndex: m.lastCallIndex,
      isLatest: m.id === latestModel,
    };
  });
  const orchestratorMode = models.length > 1 || sawExitPlan || sawEnterPlan;

  return {
    hasData: true,
    isActive,
    model: latestModel,
    modelDisplay: formatModelName(latestModel),
    modelLimit: detectModelLimit(latestModel),
    orchestratorMode,
    models,
    current: {
      promptTokens: latestPoint.promptTokens,
      uncachedInput: latestPoint.uncachedInput,
      cacheRead: latestPoint.cacheRead,
      cacheCreation: latestPoint.cacheCreation,
      outputTokens: latestPoint.outputTokens,
      nextTurnEstimate,
      cacheHitRate: latestPoint.cacheHitRate,
      lastDelta: latestPoint.delta,
      lastUpdatedAt: latestPoint.createdAt || updatedAt,
      isEstimated: Boolean(latestPoint.estimated),
    },
    session: {
      apiCalls,
      userTurns,
      toolCalls: totalToolCalls,
      totalSteps: steps.length,
      totalUncachedInput,
      totalCacheRead,
      totalCacheCreation,
      totalOutput,
      costUsd: totalCostUsd,
      cacheSavedUsd: totalCacheSavedUsd,
      overallCacheHitRate,
      startedAt,
      updatedAt,
      compactionCount: compactions.length,
      transcriptBytes,
    },
    breakdown: buckets,
    toolBreakdown,
    timeline,
    compactions,
    topConsumers,
  };
}

function cleanUserTitle(raw) {
  if (typeof raw !== 'string') return '';
  const reqMatch = raw.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  const base = reqMatch ? reqMatch[1] : raw
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, ' ')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, ' ')
    .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/gi, ' ')
    .replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, ' ');
  const stripped = base
    .replace(/<\/?USER_REQUEST>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return '';
  return stripped.length > 56 ? `${stripped.slice(0, 55).trimEnd()}…` : stripped;
}

/**
 * Extract lightweight per-API-call usage events and title from one transcript.jsonl.
 */
export function extractUsageSummary(text, convId = '') {
  const raw = typeof text === 'string' ? text : '';
  const events = [];
  let title = '';
  let firstTs = 0;
  let lastTs = 0;
  let lastModel = '';

  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    let step;
    try {
      step = JSON.parse(line);
    } catch {
      continue;
    }
    if (!step || typeof step !== 'object') continue;

    const ts = step.created_at ? Date.parse(step.created_at) || 0 : 0;
    if (ts > 0) {
      if (!firstTs || ts < firstTs) firstTs = ts;
      if (ts > lastTs) lastTs = ts;
    }

    if (!title && step.type === 'USER_INPUT' && typeof step.content === 'string') {
      title = cleanUserTitle(step.content);
    }

    if (typeof step.model === 'string' && step.model) {
      lastModel = step.model;
    }

    if (step.type !== 'PLANNER_RESPONSE' && step.type !== 'CHECKPOINT') continue;
    const hasInput = typeof step.input_tokens === 'number' && Number.isFinite(step.input_tokens);
    const hasCache = typeof step.cache_read_tokens === 'number' && Number.isFinite(step.cache_read_tokens);
    if (!hasInput && !hasCache) continue;

    events.push({
      ts,
      model: (typeof step.model === 'string' && step.model) || lastModel || 'unknown',
      uncachedInput: Math.max(0, Number(step.input_tokens) || 0),
      cacheRead: Math.max(0, Number(step.cache_read_tokens) || 0),
      cacheCreation: Math.max(0, Number(step.cache_creation_tokens) || 0),
      output: Math.max(0, Number(step.output_tokens) || 0),
    });
  }

  return {
    convId,
    title: title || (convId ? convId.slice(0, 8) : 'Untitled'),
    firstTs,
    lastTs,
    events,
  };
}

function startOfLocalDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function fmtHHMM(ms) {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function fmtMMDD(ms) {
  const d = new Date(ms);
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
}

function summarizeWindow(convSummaries, key, now, activeConvId) {
  const HOUR_MS = 3600 * 1000;
  const DAY_MS = 24 * HOUR_MS;
  const todayStart = startOfLocalDay(now);

  let start = 0;
  let buckets = [];
  let bucketOf = null;

  if (key === '5h') {
    const slotMs = 30 * 60 * 1000;
    start = now - 5 * HOUR_MS;
    buckets = Array.from({ length: 10 }, (_, i) => ({
      label: fmtHHMM(start + i * slotMs),
      uncachedInput: 0,
      cacheRead: 0,
      output: 0,
      effectiveTokens: 0,
      inputCostUsd: 0,
      cacheCostUsd: 0,
      outputCostUsd: 0,
      costUsd: 0,
      calls: 0,
    }));
    bucketOf = (ts) => Math.min(9, Math.max(0, Math.floor((ts - start) / slotMs)));
  } else if (key === 'today') {
    start = todayStart;
    const curHour = new Date(now).getHours();
    const count = Math.max(6, curHour + 1);
    buckets = Array.from({ length: count }, (_, h) => ({
      label: `${pad2(h)}:00`,
      uncachedInput: 0,
      cacheRead: 0,
      output: 0,
      effectiveTokens: 0,
      inputCostUsd: 0,
      cacheCostUsd: 0,
      outputCostUsd: 0,
      costUsd: 0,
      calls: 0,
    }));
    bucketOf = (ts) => Math.min(count - 1, Math.max(0, Math.floor((ts - start) / HOUR_MS)));
  } else if (key === '7d') {
    start = todayStart - 6 * DAY_MS;
    buckets = Array.from({ length: 7 }, (_, i) => ({
      label: fmtMMDD(start + i * DAY_MS),
      uncachedInput: 0,
      cacheRead: 0,
      output: 0,
      effectiveTokens: 0,
      inputCostUsd: 0,
      cacheCostUsd: 0,
      outputCostUsd: 0,
      costUsd: 0,
      calls: 0,
    }));
    bucketOf = (ts) => Math.min(6, Math.max(0, Math.floor((ts - start) / DAY_MS)));
  }

  let calls = 0;
  let uncachedInput = 0;
  let cacheRead = 0;
  let cacheCreation = 0;
  let output = 0;
  let inputCostUsd = 0;
  let cacheCostUsd = 0;
  let outputCostUsd = 0;
  let costUsd = 0;
  let cacheSavedUsd = 0;
  let oldestTs = null;
  let last1hEffective = 0;
  let last1hCostUsd = 0;
  const oneHourStart = now - HOUR_MS;

  const modelMap = new Map();
  const convList = [];
  const allDayMap = key === 'all' ? new Map() : null;

  for (const conv of convSummaries) {
    let convCalls = 0;
    let convUncached = 0;
    let convCacheRead = 0;
    let convOutput = 0;
    let convCostUsd = 0;
    let convCacheSavedUsd = 0;
    let convLastTs = 0;
    const convModels = new Set();

    for (const ev of conv.events || []) {
      if (start > 0 && (!ev.ts || ev.ts < start || ev.ts > now + 60_000)) continue;

      const eff = ev.uncachedInput + ev.output;
      const evCost = calculateTokenCost(ev.model, ev);
      calls += 1;
      uncachedInput += ev.uncachedInput;
      cacheRead += ev.cacheRead;
      cacheCreation += ev.cacheCreation;
      output += ev.output;
      inputCostUsd += evCost.inputCostUsd;
      cacheCostUsd += evCost.cacheCostUsd;
      outputCostUsd += evCost.outputCostUsd;
      costUsd += evCost.costUsd;
      cacheSavedUsd += evCost.cacheSavedUsd;

      if (ev.ts > 0) {
        if (oldestTs === null || ev.ts < oldestTs) oldestTs = ev.ts;
        if (ev.ts > convLastTs) convLastTs = ev.ts;
        if (key === '5h' && ev.ts >= oneHourStart) {
          last1hEffective += eff;
          last1hCostUsd += evCost.costUsd;
        }
      }

      convCalls += 1;
      convUncached += ev.uncachedInput;
      convCacheRead += ev.cacheRead;
      convOutput += ev.output;
      convCostUsd += evCost.costUsd;
      convCacheSavedUsd += evCost.cacheSavedUsd;
      convModels.add(formatModelName(ev.model));

      let m = modelMap.get(ev.model);
      if (!m) {
        m = {
          id: ev.model,
          display: formatModelName(ev.model),
          pricing: evCost.pricing,
          calls: 0,
          convIds: new Set(),
          uncachedInput: 0,
          cacheRead: 0,
          cacheCreation: 0,
          output: 0,
          inputCostUsd: 0,
          cacheCostUsd: 0,
          outputCostUsd: 0,
          costUsd: 0,
          cacheSavedUsd: 0,
        };
        modelMap.set(ev.model, m);
      }
      m.calls += 1;
      m.convIds.add(conv.convId);
      m.uncachedInput += ev.uncachedInput;
      m.cacheRead += ev.cacheRead;
      m.cacheCreation += ev.cacheCreation;
      m.output += ev.output;
      m.inputCostUsd += evCost.inputCostUsd;
      m.cacheCostUsd += evCost.cacheCostUsd;
      m.outputCostUsd += evCost.outputCostUsd;
      m.costUsd += evCost.costUsd;
      m.cacheSavedUsd += evCost.cacheSavedUsd;

      if (key === 'all' && ev.ts > 0) {
        const dayMs = startOfLocalDay(ev.ts);
        let b = allDayMap.get(dayMs);
        if (!b) {
          b = {
            dayMs,
            label: fmtMMDD(dayMs),
            uncachedInput: 0,
            cacheRead: 0,
            output: 0,
            effectiveTokens: 0,
            inputCostUsd: 0,
            cacheCostUsd: 0,
            outputCostUsd: 0,
            costUsd: 0,
            calls: 0,
          };
          allDayMap.set(dayMs, b);
        }
        b.uncachedInput += ev.uncachedInput;
        b.cacheRead += ev.cacheRead;
        b.output += ev.output;
        b.effectiveTokens += eff;
        b.inputCostUsd += evCost.inputCostUsd;
        b.cacheCostUsd += evCost.cacheCostUsd;
        b.outputCostUsd += evCost.outputCostUsd;
        b.costUsd += evCost.costUsd;
        b.calls += 1;
      } else if (bucketOf && ev.ts >= start) {
        const idx = bucketOf(ev.ts);
        const b = buckets[idx];
        if (b) {
          b.uncachedInput += ev.uncachedInput;
          b.cacheRead += ev.cacheRead;
          b.output += ev.output;
          b.effectiveTokens += eff;
          b.inputCostUsd += evCost.inputCostUsd;
          b.cacheCostUsd += evCost.cacheCostUsd;
          b.outputCostUsd += evCost.outputCostUsd;
          b.costUsd += evCost.costUsd;
          b.calls += 1;
        }
      }
    }

    if (convCalls > 0) {
      const convEff = convUncached + convOutput;
      convList.push({
        id: conv.convId,
        shortId: conv.convId.slice(0, 8),
        title: conv.title,
        updatedAt: convLastTs ? new Date(convLastTs).toISOString() : null,
        calls: convCalls,
        models: [...convModels],
        uncachedInput: convUncached,
        cacheRead: convCacheRead,
        output: convOutput,
        effectiveTokens: convEff,
        totalTokens: convUncached + convCacheRead + convOutput,
        costUsd: convCostUsd,
        cacheSavedUsd: convCacheSavedUsd,
        isCurrent: Boolean(activeConvId && conv.convId === activeConvId),
      });
    }
  }

  if (key === 'all' && allDayMap) {
    buckets = [...allDayMap.values()]
      .sort((a, b) => a.dayMs - b.dayMs)
      .slice(-14)
      .map(({ dayMs: _ignore, ...rest }) => rest);
  }

  const byModel = [...modelMap.values()]
    .map((m) => {
      const totalIn = m.uncachedInput + m.cacheRead + m.cacheCreation;
      const effectiveTokens = m.uncachedInput + m.output;
      return {
        id: m.id,
        display: m.display,
        pricing: m.pricing,
        calls: m.calls,
        conversations: m.convIds.size,
        uncachedInput: m.uncachedInput,
        cacheRead: m.cacheRead,
        cacheCreation: m.cacheCreation,
        output: m.output,
        effectiveTokens,
        totalTokens: totalIn + m.output,
        inputCostUsd: m.inputCostUsd,
        cacheCostUsd: m.cacheCostUsd,
        outputCostUsd: m.outputCostUsd,
        costUsd: m.costUsd,
        cacheSavedUsd: m.cacheSavedUsd,
        cacheHitRate: totalIn > 0 ? m.cacheRead / totalIn : 0,
      };
    })
    .sort((a, b) => b.costUsd - a.costUsd || b.effectiveTokens - a.effectiveTokens || b.calls - a.calls);

  const topConversations = convList
    .sort((a, b) => b.costUsd - a.costUsd || b.effectiveTokens - a.effectiveTokens || b.calls - a.calls)
    .slice(0, 8);

  const totalIn = uncachedInput + cacheRead + cacheCreation;
  const effectiveTokens = uncachedInput + output;

  const win = {
    calls,
    conversations: convList.length,
    uncachedInput,
    cacheRead,
    cacheCreation,
    output,
    effectiveTokens,
    totalTokens: totalIn + output,
    inputCostUsd,
    cacheCostUsd,
    outputCostUsd,
    costUsd,
    cacheSavedUsd,
    cacheHitRate: totalIn > 0 ? cacheRead / totalIn : 0,
    byModel,
    topConversations,
    buckets,
  };

  if (key === '5h') {
    win.oldestTs = oldestTs;
    win.nextRollOffAt = oldestTs ? new Date(oldestTs + 5 * HOUR_MS).toISOString() : null;
    win.last1hEffective = last1hEffective;
    win.last1hCostUsd = last1hCostUsd;
  }

  return win;
}

/**
 * Aggregate local transcript summaries across 5h, today, 7d, and all-time windows.
 */
export function aggregateUsageWindows(convSummaries, { now = Date.now(), activeConvId = '' } = {}) {
  const list = Array.isArray(convSummaries) ? convSummaries : [];
  return {
    generatedAt: new Date(now).toISOString(),
    conversationCount: list.length,
    activeConversationId: activeConvId || null,
    windows: {
      '5h': summarizeWindow(list, '5h', now, activeConvId),
      today: summarizeWindow(list, 'today', now, activeConvId),
      '7d': summarizeWindow(list, '7d', now, activeConvId),
      all: summarizeWindow(list, 'all', now, activeConvId),
    },
  };
}

function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.min(1, Math.max(0, n));
}

function derivePoolMeta(models) {
  const ids = models.map((m) => String(m.modelId || '').toLowerCase());
  const hasGemini = ids.some((id) => id.startsWith('gemini-'));
  const hasClaude = ids.some((id) => id.startsWith('claude-'));
  const hasGpt = ids.some((id) => id.startsWith('gpt-'));
  const hasOrch = ids.some((id) => id.includes('orchestrator'));
  const allFlash = ids.length > 0 && ids.every((id) => id.includes('flash'));

  const famSet = new Set();
  for (const m of models) {
    const base = String(m.label || formatModelName(m.modelId || ''))
      .replace(/\s*\((?:Low|Medium|High|XHigh|Minimal)\)\s*$/i, '')
      .trim();
    if (base) famSet.add(base);
  }
  const families = [...famSet];

  if (hasGemini && !hasClaude && !hasGpt) {
    return {
      familyKey: 'gemini',
      name: allFlash ? 'Gemini Flash' : hasOrch ? 'Gemini 4 / Orchestrator' : 'Gemini',
      families,
    };
  }
  if (hasClaude && hasGpt) {
    return {
      familyKey: 'claude_gpt',
      name: 'Claude 5.5 & GPT-OSS',
      families,
    };
  }
  if (hasClaude) {
    return { familyKey: 'claude', name: 'Claude', families };
  }
  if (hasGpt) {
    return { familyKey: 'gpt', name: 'GPT', families };
  }
  return {
    familyKey: 'other',
    name: families[0] || 'Models',
    families,
  };
}

/**
 * Normalize Antigravity LanguageServerService/GetUserStatus into CodexBar-style quota pools.
 */
export function normalizeQuotaStatus(rawResponse, now = Date.now()) {
  const us = rawResponse?.userStatus;
  if (!us || typeof us !== 'object') {
    return {
      available: false,
      reason: 'empty_user_status',
      fetchedAt: new Date(now).toISOString(),
      planName: '',
      planTier: '',
      credits: { prompt: null, flow: null },
      pools: [],
      totalModels: 0,
    };
  }

  const planName = us.userTier?.name || us.planStatus?.planInfo?.planName || '';
  const planTier = us.planStatus?.planInfo?.teamsTier || '';
  const credits = {
    prompt: Number.isFinite(Number(us.planStatus?.availablePromptCredits))
      ? Number(us.planStatus.availablePromptCredits)
      : null,
    flow: Number.isFinite(Number(us.planStatus?.availableFlowCredits))
      ? Number(us.planStatus.availableFlowCredits)
      : null,
  };

  const configs = Array.isArray(us.cascadeModelConfigData?.clientModelConfigs)
    ? us.cascadeModelConfigData.clientModelConfigs
    : [];

  const groups = new Map();
  let totalModels = 0;

  for (const c of configs) {
    if (!c || typeof c !== 'object' || !c.quotaInfo || typeof c.quotaInfo !== 'object') continue;
    totalModels += 1;
    const rem = clamp01(c.quotaInfo.remainingFraction);
    const resetTime = typeof c.quotaInfo.resetTime === 'string' && c.quotaInfo.resetTime ? c.quotaInfo.resetTime : null;
    const key = `${resetTime || 'none'}|${Math.round(rem * 1000)}`;
    if (!groups.has(key)) {
      groups.set(key, { remainingFraction: rem, resetTime, models: [] });
    }
    groups.get(key).models.push({
      label: c.label || formatModelName(c.modelId || ''),
      modelId: c.modelId || '',
      tagTitle: c.tagTitle || '',
    });
  }

  const HOUR_MS = 3600 * 1000;
  const DAY_MS = 24 * HOUR_MS;
  const WINDOW_ORDER = { '5h': 0, '24h': 1, '7d': 2 };

  const pools = [...groups.values()]
    .map((g) => {
      const remainingFraction = g.remainingFraction;
      const usedFraction = clamp01(1 - remainingFraction);
      const resetMs = g.resetTime ? Date.parse(g.resetTime) : NaN;
      const msUntilReset = Number.isFinite(resetMs) ? Math.max(0, resetMs - now) : null;

      let windowType = '7d';
      let windowDurationMs = 7 * DAY_MS;
      if (msUntilReset !== null && msUntilReset <= 6 * HOUR_MS) {
        windowType = '5h';
        windowDurationMs = 5 * HOUR_MS;
      } else if (msUntilReset !== null && msUntilReset <= 28 * HOUR_MS) {
        windowType = '24h';
        windowDurationMs = DAY_MS;
      }

      const timeRemainingFraction = msUntilReset !== null ? clamp01(msUntilReset / windowDurationMs) : null;
      const timeElapsedFraction = timeRemainingFraction !== null ? clamp01(1 - timeRemainingFraction) : null;

      let pace = 'steady';
      if (remainingFraction <= 0.1) {
        pace = 'critical';
      } else if (timeElapsedFraction !== null && timeElapsedFraction > 0.05 && usedFraction > timeElapsedFraction + 0.15) {
        pace = 'fast';
      } else if (remainingFraction <= 0.25) {
        pace = 'low';
      }

      const meta = derivePoolMeta(g.models);
      return {
        id: `${meta.familyKey}-${windowType}`,
        name: meta.name,
        familyKey: meta.familyKey,
        windowType,
        remainingFraction,
        usedFraction,
        resetTime: g.resetTime,
        msUntilReset,
        timeRemainingFraction,
        timeElapsedFraction,
        pace,
        families: meta.families,
        models: g.models,
      };
    })
    .sort((a, b) => (WINDOW_ORDER[a.windowType] ?? 9) - (WINDOW_ORDER[b.windowType] ?? 9) || a.name.localeCompare(b.name));

  return {
    available: true,
    fetchedAt: new Date(now).toISOString(),
    planName,
    planTier,
    credits,
    pools,
    totalModels,
  };
}

const PACE_PRIORITY = { critical: 4, fast: 3, low: 2, steady: 1, full: 0 };

function computeWindowAndPace(remainingFraction, resetTime, windowHint, now) {
  const HOUR_MS = 3600 * 1000;
  const DAY_MS = 24 * HOUR_MS;
  const usedFraction = clamp01(1 - remainingFraction);
  const resetMs = resetTime ? Date.parse(resetTime) : NaN;
  const msUntilReset = Number.isFinite(resetMs) ? Math.max(0, resetMs - now) : null;

  let windowType = '7d';
  let windowDurationMs = 7 * DAY_MS;
  if (windowHint === '5h' || (windowHint !== 'weekly' && msUntilReset !== null && msUntilReset <= 6 * HOUR_MS)) {
    windowType = '5h';
    windowDurationMs = 5 * HOUR_MS;
  } else if (windowHint !== 'weekly' && windowHint !== '5h' && msUntilReset !== null && msUntilReset <= 28 * HOUR_MS) {
    windowType = '24h';
    windowDurationMs = DAY_MS;
  }

  const timeRemainingFraction = msUntilReset !== null ? clamp01(msUntilReset / windowDurationMs) : null;
  const timeElapsedFraction = timeRemainingFraction !== null ? clamp01(1 - timeRemainingFraction) : null;

  let pace = 'steady';
  if (remainingFraction >= 0.999) {
    pace = 'full';
  } else if (remainingFraction <= 0.1) {
    pace = 'critical';
  } else if (timeElapsedFraction !== null && timeElapsedFraction > 0.05 && usedFraction > timeElapsedFraction + 0.15) {
    pace = 'fast';
  } else if (remainingFraction <= 0.25) {
    pace = 'low';
  }

  return {
    windowType,
    remainingFraction,
    usedFraction,
    resetTime: resetTime || null,
    msUntilReset,
    timeRemainingFraction,
    timeElapsedFraction,
    pace,
  };
}

function matchModelsForGroup(familyKey, groupDescription, clientModelConfigs) {
  const matched = [];
  for (const c of clientModelConfigs) {
    const id = String(c?.modelId || '').toLowerCase();
    if (!id) continue;
    const isMatch =
      (familyKey === 'gemini' && id.startsWith('gemini-')) ||
      (familyKey === 'claude_gpt' && (id.startsWith('claude-') || id.startsWith('gpt-'))) ||
      (familyKey === 'claude' && id.startsWith('claude-')) ||
      (familyKey === 'gpt' && id.startsWith('gpt-'));
    if (isMatch) {
      matched.push({
        label: c.label || formatModelName(c.modelId),
        modelId: c.modelId,
        tagTitle: c.tagTitle || '',
      });
    }
  }
  if (matched.length) return matched;

  const afterColon = String(groupDescription || '').split(':').slice(1).join(':').trim();
  if (!afterColon) return [];
  return afterColon
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((label) => ({ label, modelId: '', tagTitle: '' }));
}

/**
 * Normalize RetrieveUserQuotaSummary (enriched with GetUserStatus) into multi-bucket model groups.
 */
export function normalizeQuotaSummary(quotaSummaryRaw, userStatusRaw = null, now = Date.now()) {
  const us = userStatusRaw?.userStatus || {};
  const planName = us.userTier?.name || us.planStatus?.planInfo?.planName || '';
  const planTier = us.planStatus?.planInfo?.teamsTier || '';
  const credits = {
    prompt: Number.isFinite(Number(us.planStatus?.availablePromptCredits))
      ? Number(us.planStatus.availablePromptCredits)
      : null,
    flow: Number.isFinite(Number(us.planStatus?.availableFlowCredits))
      ? Number(us.planStatus.availableFlowCredits)
      : null,
  };
  const clientModelConfigs = Array.isArray(us.cascadeModelConfigData?.clientModelConfigs)
    ? us.cascadeModelConfigData.clientModelConfigs
    : [];
  const modelLimits = extractModelContextLimits(userStatusRaw);

  const rawGroups = quotaSummaryRaw?.response?.groups;
  if (!Array.isArray(rawGroups) || !rawGroups.length) {
    const legacy = normalizeQuotaStatus(userStatusRaw, now);
    return {
      available: legacy.available,
      source: 'GetUserStatus',
      fetchedAt: legacy.fetchedAt,
      planName: legacy.planName,
      planTier: legacy.planTier,
      credits: legacy.credits,
      summaryDescription: '',
      groups: legacy.pools.map((p) => ({
        id: p.id,
        name: p.name,
        familyKey: p.familyKey,
        description: '',
        worstPace: p.pace,
        buckets: [
          {
            bucketId: p.id,
            displayName: '',
            description: '',
            windowType: p.windowType,
            remainingFraction: p.remainingFraction,
            usedFraction: p.usedFraction,
            resetTime: p.resetTime,
            msUntilReset: p.msUntilReset,
            timeRemainingFraction: p.timeRemainingFraction,
            timeElapsedFraction: p.timeElapsedFraction,
            pace: p.pace,
          },
        ],
        models: p.models,
      })),
      totalModels: legacy.totalModels,
      modelLimits,
    };
  }

  const WIN_ORDER = { '5h': 0, '24h': 1, '7d': 2 };

  const groups = rawGroups.map((g, idx) => {
    const displayName = String(g?.displayName || `Group ${idx + 1}`);
    const rawBuckets = Array.isArray(g?.buckets) ? g.buckets : [];
    const hintText = `${displayName} ${rawBuckets.map((b) => b?.bucketId || '').join(' ')}`;
    let familyKey = 'other';
    if (/gemini/i.test(hintText)) familyKey = 'gemini';
    else if (/claude|gpt|3p/i.test(hintText)) familyKey = 'claude_gpt';

    const buckets = rawBuckets
      .map((b) => {
        const rem = clamp01(b?.remainingFraction);
        const calc = computeWindowAndPace(rem, b?.resetTime || null, b?.window || '', now);
        return {
          bucketId: b?.bucketId || `${familyKey}-${calc.windowType}`,
          displayName: b?.displayName || '',
          description: b?.description || '',
          ...calc,
        };
      })
      .sort((a, b) => (WIN_ORDER[a.windowType] ?? 9) - (WIN_ORDER[b.windowType] ?? 9));

    let worstPace = 'full';
    for (const b of buckets) {
      if ((PACE_PRIORITY[b.pace] ?? 0) > (PACE_PRIORITY[worstPace] ?? 0)) {
        worstPace = b.pace;
      }
    }

    const models = matchModelsForGroup(familyKey, g?.description || '', clientModelConfigs);

    return {
      id: `${familyKey}-${idx}`,
      name: displayName,
      familyKey,
      description: g?.description || '',
      worstPace,
      buckets,
      models,
    };
  });

  return {
    available: true,
    source: 'RetrieveUserQuotaSummary',
    fetchedAt: new Date(now).toISOString(),
    planName,
    planTier,
    credits,
    summaryDescription: quotaSummaryRaw?.response?.description || '',
    groups,
    totalModels: clientModelConfigs.length || groups.reduce((a, g) => a + g.models.length, 0),
    modelLimits,
  };
}

function firstNonEmptyLine(text, maxLen = 60) {
  if (typeof text !== 'string' || !text) return '';
  for (const raw of text.split(/\r?\n/)) {
    const clean = raw.trim();
    if (!clean) continue;
    return oneLine(clean, maxLen);
  }
  return '';
}

function stringifyToolCalls(toolCalls, cap = 80000) {
  if (!Array.isArray(toolCalls) || !toolCalls.length) return '';
  try {
    const raw = JSON.stringify(toolCalls);
    return raw.length > cap ? raw.slice(0, cap) : raw;
  } catch {
    return '';
  }
}

/**
 * Parse a full (or compact) transcript.jsonl into a searchable index + raw detail map.
 */
export function extractInspectorIndex(text) {
  const raw = typeof text === 'string' ? text : '';
  const lines = raw.split('\n');
  const items = [];
  const byRowId = new Map();
  const byStepIndex = new Map();

  let lastPlannerCalls = [];
  let toolCursor = 0;
  let prevPromptTokens = null;
  let lastCheckpointStepIndex = -1;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (!line || !line.trim()) continue;
    let step;
    try {
      step = JSON.parse(line);
      if (!step || typeof step !== 'object') continue;
    } catch {
      continue;
    }

    const rowId = items.length;
    const stepIndex = Number.isFinite(step.step_index) ? step.step_index : idx;
    const type = typeof step.type === 'string' && step.type ? step.type : 'UNKNOWN';
    const content = typeof step.content === 'string' ? step.content : '';
    const thinking = typeof step.thinking === 'string' ? step.thinking : '';
    const errorText =
      typeof step.error === 'string'
        ? step.error
        : step.error && typeof step.error === 'object'
          ? JSON.stringify(step.error, null, 2)
          : '';
    const toolCallsRaw = Array.isArray(step.tool_calls) ? step.tool_calls : [];
    const mediaCount = Array.isArray(step.media) ? step.media.length : 0;
    const createdAt = step.created_at || null;
    const model = typeof step.model === 'string' ? step.model : '';
    const modelDisplay = model ? formatModelName(model) : '';

    let kind = 'system';
    let subKind = 'system';
    let toolName = '';
    let label = type;
    let toolCallNames = [];

    let promptTokens = null;
    let uncachedInput = null;
    let cacheRead = null;
    let cacheCreation = null;
    let outputTokens = null;
    let delta = null;

    if (type === 'USER_INPUT') {
      kind = 'user';
      subKind = 'user';
      label = firstNonEmptyLine(content, 60) || (mediaCount > 0 ? `[media ×${mediaCount}]` : 'USER_INPUT');
    } else if (type === 'PLANNER_RESPONSE') {
      kind = 'assistant';
      subKind = 'assistant';
      lastPlannerCalls = toolCallsRaw;
      toolCursor = 0;
      toolCallNames = toolCallsRaw.map((tc) => describeToolCall(tc)).filter(Boolean);
      if (toolCallNames.length) {
        label =
          toolCallNames.slice(0, 2).join(', ') +
          (toolCallNames.length > 2 ? ` +${toolCallNames.length - 2}` : '');
      } else {
        label = firstNonEmptyLine(content, 60) || 'PLANNER_RESPONSE';
      }

      const hasIn = typeof step.input_tokens === 'number' && Number.isFinite(step.input_tokens);
      const hasCa = typeof step.cache_read_tokens === 'number' && Number.isFinite(step.cache_read_tokens);
      if (hasIn || hasCa) {
        uncachedInput = Math.max(0, Number(step.input_tokens) || 0);
        cacheRead = Math.max(0, Number(step.cache_read_tokens) || 0);
        cacheCreation = Math.max(0, Number(step.cache_creation_tokens) || 0);
        outputTokens = Math.max(0, Number(step.output_tokens) || 0);
        promptTokens = uncachedInput + cacheRead + cacheCreation;
        delta = prevPromptTokens === null ? promptTokens : promptTokens - prevPromptTokens;
        prevPromptTokens = promptTokens;
      }
    } else if (type === 'GENERIC') {
      kind = 'tool';
      subKind = 'tool';
      const tc = lastPlannerCalls[toolCursor] || null;
      toolCursor += 1;
      toolName = tc?.name || '';
      label = describeToolCall(tc) || toolName || `tool_result #${stepIndex}`;
    } else if (type === 'CHECKPOINT') {
      kind = 'system';
      subKind = 'checkpoint';
      label = 'CHECKPOINT';
      lastCheckpointStepIndex = stepIndex;
    } else {
      kind = 'system';
      subKind = type === 'ERROR_MESSAGE' ? 'error' : 'system';
      label = firstNonEmptyLine(content || errorText, 60) || type;
    }

    const previewSource =
      content ||
      (toolCallNames.length ? toolCallNames.join(', ') : '') ||
      thinking ||
      errorText;
    const preview = oneLine(previewSource, 140);
    const estTokens = stepTextWeight(step);

    const searchParts = [
      label,
      toolName,
      modelDisplay,
      content.length > 10000 ? content.slice(0, 10000) : content,
      thinking.length > 4000 ? thinking.slice(0, 4000) : thinking,
      errorText.length > 2000 ? errorText.slice(0, 2000) : errorText,
      stringifyToolCalls(toolCallsRaw, 4000),
    ];
    let searchBlob = searchParts.filter(Boolean).join('\n').toLowerCase();
    if (searchBlob.length > 16000) searchBlob = searchBlob.slice(0, 16000);

    const item = {
      rowId,
      stepIndex,
      type,
      kind,
      subKind,
      createdAt,
      model,
      modelDisplay,
      toolName,
      label,
      toolCallNames,
      estTokens,
      promptTokens,
      uncachedInput,
      cacheRead,
      cacheCreation,
      outputTokens,
      delta,
      preview,
      hasContent: content.length > 0,
      hasThinking: thinking.length > 0,
      toolCallCount: toolCallsRaw.length,
      hasError: errorText.length > 0,
      mediaCount,
      compactedOut: false,
      searchBlob,
    };
    items.push(item);

    const rec = {
      item,
      content,
      thinking,
      error: errorText,
      toolCallsRaw,
    };
    byRowId.set(rowId, rec);
    byStepIndex.set(stepIndex, rec);
  }

  const hasCheckpoint = lastCheckpointStepIndex >= 0;
  if (hasCheckpoint) {
    for (const it of items) {
      if (it.stepIndex < lastCheckpointStepIndex) it.compactedOut = true;
    }
  }

  return {
    items,
    byRowId,
    byStepIndex,
    lastCheckpointStepIndex,
    hasCheckpoint,
  };
}

/**
 * Filter, paginate, and summarize indexed transcript steps.
 */
export function queryInspectorSteps(index, opts = {}) {
  const allItems = Array.isArray(index?.items) ? index.items : [];
  const hasCheckpoint = Boolean(index?.hasCheckpoint);
  const lastCheckpointStepIndex = Number.isFinite(index?.lastCheckpointStepIndex)
    ? index.lastCheckpointStepIndex
    : -1;

  const requestedScope = opts.scope === 'all' || opts.scope === 'active' ? opts.scope : 'auto';
  const effectiveScope = requestedScope === 'auto' ? (hasCheckpoint ? 'active' : 'all') : requestedScope;
  const activeCount = allItems.reduce((acc, it) => acc + (it.compactedOut ? 0 : 1), 0);

  const scoped =
    effectiveScope === 'active' && hasCheckpoint
      ? allItems.filter((it) => !it.compactedOut)
      : allItems;

  const counts = { all: scoped.length, user: 0, assistant: 0, tool: 0, system: 0 };
  for (const it of scoped) {
    if (it.kind === 'user') counts.user += 1;
    else if (it.kind === 'assistant') counts.assistant += 1;
    else if (it.kind === 'tool') counts.tool += 1;
    else counts.system += 1;
  }

  const q = typeof opts.q === 'string' ? opts.q.trim().toLowerCase() : '';
  const qNum = q.startsWith('#') ? q.slice(1) : q;
  const searched = q
    ? scoped.filter((it) => it.searchBlob.includes(q) || `#${it.stepIndex}` === q || String(it.stepIndex) === qNum)
    : scoped;

  const kind = ['all', 'user', 'assistant', 'tool', 'system'].includes(opts.kind) ? opts.kind : 'all';
  const filtered = kind === 'all' ? searched : searched.filter((it) => it.kind === kind);

  const order = opts.order === 'asc' ? 'asc' : 'desc';
  const sorted = [...filtered].sort((a, b) =>
    order === 'asc'
      ? (a.stepIndex - b.stepIndex || a.rowId - b.rowId)
      : (b.stepIndex - a.stepIndex || b.rowId - a.rowId),
  );

  const limit = Math.min(200, Math.max(1, Number(opts.limit) || 40));
  const offset = Math.max(0, Number(opts.offset) || 0);
  const page = sorted.slice(offset, offset + limit).map(({ searchBlob: _sb, ...pub }) => pub);

  return {
    total: allItems.length,
    activeCount,
    hasCheckpoint,
    lastCheckpointStepIndex,
    scope: effectiveScope,
    counts,
    filteredTotal: sorted.length,
    offset,
    limit,
    items: page,
  };
}

/**
 * Retrieve full (optionally bounded) prompt/thinking/tool-call payload by rowId or stepIndex.
 */
export function getInspectorStepDetail(index, selector, maxChars = 60000) {
  let rec = null;
  if (selector && typeof selector === 'object') {
    const rowId = Number(selector.rowId);
    const stepIndex = Number(selector.stepIndex);
    if (Number.isFinite(rowId) && index?.byRowId instanceof Map) {
      rec = index.byRowId.get(rowId) || null;
    }
    if (!rec && Number.isFinite(stepIndex) && index?.byStepIndex instanceof Map) {
      rec = index.byStepIndex.get(stepIndex) || null;
    }
  } else {
    const num = Number(selector);
    if (Number.isFinite(num) && index?.byStepIndex instanceof Map) {
      rec = index.byStepIndex.get(num) || null;
    }
  }
  if (!rec) return null;

  const cap = Math.min(400000, Math.max(2000, Number(maxChars) || 60000));
  const { searchBlob: _sb, ...meta } = rec.item;

  const contentTotalChars = rec.content.length;
  const contentTruncated = contentTotalChars > cap;
  const content = contentTruncated ? rec.content.slice(0, cap) : rec.content;

  const thinkingTotalChars = rec.thinking.length;
  const thinkingTruncated = thinkingTotalChars > cap;
  const thinking = thinkingTruncated ? rec.thinking.slice(0, cap) : rec.thinking;

  const toolCalls = rec.toolCallsRaw.map((tc) => {
    let argsText = '';
    try {
      argsText = JSON.stringify(tc?.args ?? {}, null, 2);
    } catch {
      argsText = String(tc?.args ?? '');
    }
    if (argsText.length > cap) argsText = `${argsText.slice(0, cap)}\n…`;
    return {
      id: tc?.id || '',
      name: tc?.name || '',
      summary: describeToolCall(tc),
      argsText,
    };
  });

  return {
    ...meta,
    content,
    contentTotalChars,
    contentTruncated,
    thinking,
    thinkingTotalChars,
    thinkingTruncated,
    error: rec.error.length > cap ? rec.error.slice(0, cap) : rec.error,
    toolCalls,
  };
}
