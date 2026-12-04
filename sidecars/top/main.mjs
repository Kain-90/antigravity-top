/**
 * antigravity-top sidecar backend for Antigravity Desktop.
 *
 * Reads the active conversation's transcript.jsonl (read-only):
 *   <appData>/brain/<conv>/.system_generated/logs/transcript.jsonl
 * and serves live token usage, breakdown, timeline, and design config over GET routes.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SidecarApp, Response } from 'sidecar_sdk';
import {
  analyzeTranscriptText,
  detectModelLimit,
  extractUsageSummary,
  aggregateUsageWindows,
  normalizeQuotaSummary,
  extractInspectorIndex,
  queryInspectorSteps,
  getInspectorStepDetail,
} from './analyzer.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ID_RE = /^[0-9a-f-]{8,}$/i;

const DEFAULT_DESIGN = {
  contextLimit: 'auto',
  warnPct: 70,
  dangerPct: 85,
  lang: 'zh',
  budget5hUsd: 0,
  budgetTodayUsd: 0,
  overviewOrder: [
    'quota',
    'context',
    'burn',
    'ctx_timeline',
    'ctx_models',
    'ctx_consumers',
    'ledger_chart',
    'ledger_models',
    'ledger_convs',
  ],
  overviewVisible: {
    quota: true,
    context: true,
    burn: true,
    ctx_timeline: true,
    ctx_models: false,
    ctx_consumers: false,
    ledger_chart: false,
    ledger_models: false,
    ledger_convs: false,
  },
};

async function safeReaddir(path) {
  try {
    return await readdir(path);
  } catch {
    return [];
  }
}

async function statOf(path) {
  try {
    const s = await stat(path);
    return { mtime: s.mtimeMs, size: s.size, ino: s.ino };
  } catch {
    return { mtime: 0, size: -1, ino: 0 };
  }
}

function statOfSync(path) {
  try {
    const s = statSync(path);
    return { mtime: s.mtimeMs, size: s.size, ino: s.ino };
  } catch {
    return { mtime: 0, size: -1, ino: 0 };
  }
}

async function pathExists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Locate Antigravity appData directories containing `brain/`.
 */
async function findAppDataDirs() {
  const dirs = [];
  const dataDir = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (dataDir) {
    for (let d = dataDir; d !== dirname(d); d = dirname(d)) {
      if (basename(d) !== 'sidecar_data') continue;
      const appData = dirname(d);
      if (await pathExists(join(appData, 'brain'))) dirs.push(appData);
      break;
    }
  }
  const envAppData = process.env.ANTIGRAVITY_APP_DATA_DIR;
  if (envAppData && (await pathExists(join(envAppData, 'brain'))) && !dirs.includes(envAppData)) {
    dirs.push(envAppData);
  }
  if (dirs.length) return dirs;

  const root = join(homedir(), '.gemini');
  const names = (await safeReaddir(root)).sort();
  for (const name of names) {
    const candidate = join(root, name);
    if (await pathExists(join(candidate, 'brain'))) dirs.push(candidate);
  }
  return dirs;
}

const transcriptPath = (appData, conv) =>
  join(appData, 'brain', conv, '.system_generated', 'logs', 'transcript.jsonl');

const transcriptFullPath = (appData, conv) =>
  join(appData, 'brain', conv, '.system_generated', 'logs', 'transcript_full.jsonl');

async function locateTranscript(conv) {
  if (!conv || !ID_RE.test(conv)) return null;
  for (const appData of await findAppDataDirs()) {
    const p = transcriptPath(appData, conv);
    if (await pathExists(p)) return p;
  }
  return null;
}

async function locateFullTranscript(conv) {
  if (!conv || !ID_RE.test(conv)) return null;
  const dirs = await findAppDataDirs();
  for (const appData of dirs) {
    const p = transcriptFullPath(appData, conv);
    if (await pathExists(p)) return { path: p, source: 'full' };
  }
  for (const appData of dirs) {
    const p = transcriptPath(appData, conv);
    if (await pathExists(p)) return { path: p, source: 'compact' };
  }
  return null;
}

async function readDesign() {
  const designPath = join(__dirname, 'design.json');
  const st = await statOf(designPath);
  if (st.size < 0) return { design: { ...DEFAULT_DESIGN }, key: 'default' };
  try {
    const parsed = JSON.parse(await readFile(designPath, 'utf-8'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return {
        design: { ...DEFAULT_DESIGN, ...parsed },
        key: `${st.mtime}:${st.size}:${st.ino}`,
      };
    }
  } catch {
    // Fall back to defaults on invalid JSON while user is editing design.json.
  }
  return { design: { ...DEFAULT_DESIGN }, key: 'fallback' };
}

// Cache analyzed transcripts keyed by file path and validated by mtime/size/ino.
const analysisCache = new Map(); // path -> { key, result }
async function analyzeCached(path, st) {
  const key = `${st.mtime}:${st.size}:${st.ino}`;
  const hit = analysisCache.get(path);
  if (hit && hit.key === key) {
    analysisCache.delete(path);
    analysisCache.set(path, hit);
    return hit.result;
  }
  const text = await readFile(path, 'utf-8');
  const result = analyzeTranscriptText(text, { bytes: st.size, mtime: st.mtime });
  analysisCache.delete(path);
  analysisCache.set(path, { key, result });
  if (analysisCache.size > 32) analysisCache.delete(analysisCache.keys().next().value);
  return result;
}

const app = new SidecarApp();

const FRONTEND_MODULES = [
  'js/i18n.js',
  'js/format.js',
  'js/state.js',
  'js/charts.js',
  'js/settings.js',
  'js/views/inspector.js',
  'js/views/quota.js',
  'js/views/usage.js',
  'js/views/context.js',
  'js/views/overview.js',
  'app.js',
];

const VERSIONED_ASSETS = ['index.html', 'styles.css', ...FRONTEND_MODULES];

function computeAssetVersion(mtimes) {
  let maxMtime = 0;
  let sumMtime = 0;
  for (const m of mtimes) {
    const rounded = Math.round(m || 0);
    if (rounded > maxMtime) maxMtime = rounded;
    sumMtime += rounded;
  }
  return `${maxMtime}-${sumMtime}`;
}

function getAssetVersionSync() {
  return computeAssetVersion(VERSIONED_ASSETS.map((rel) => statOfSync(join(__dirname, rel)).mtime));
}

async function getAssetVersion() {
  const stats = await Promise.all(VERSIONED_ASSETS.map((rel) => statOf(join(__dirname, rel))));
  return computeAssetVersion(stats.map((s) => s.mtime));
}

let jsBundleCache = { version: '', code: '' };

function stripModuleSyntax(src) {
  return src
    .replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?\r?\n?/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, '');
}

async function getBundledAppJs() {
  const version = await getAssetVersion();
  if (jsBundleCache.version === version && jsBundleCache.code) {
    return jsBundleCache.code;
  }
  const parts = await Promise.all(
    FRONTEND_MODULES.map(async (rel) => {
      const raw = await readFile(join(__dirname, rel), 'utf-8');
      return `// --- ${rel} ---\n${stripModuleSyntax(raw)}`;
    }),
  );
  const code = `(() => {\n'use strict';\n${parts.join('\n')}\n})();\n`;
  jsBundleCache = { version, code };
  return code;
}

// Read static assets freshly on each request with cache-busting query versions.
app.page('/', () => {
  const html = readFileSync(join(__dirname, 'index.html'), 'utf-8');
  const v = getAssetVersionSync();
  return html
    .replace('href="/styles.css"', `href="/styles.css?v=${v}"`)
    .replace('src="/app.js"', `src="/app.js?v=${v}"`);
});
app.api('/styles.css', async () => new Response(await readFile(join(__dirname, 'styles.css'), 'utf-8'), { contentType: 'text/css' }), 'GET');
app.api('/app.js', async () => new Response(await getBundledAppJs(), { contentType: 'application/javascript' }), 'GET');

app.api('/api/context', async (data) => {
  const conv = data.conversationId || app.config.conversationId || '';
  const [{ design, key: designKey }, assetVersion, path] = await Promise.all([
    readDesign(),
    getAssetVersion(),
    locateTranscript(conv),
  ]);
  if (!path) {
    const etag = `${conv}|missing|${designKey}|${assetVersion}`;
    if (data.etag && data.etag === etag) {
      return { conversationId: conv || null, found: false, unchanged: true, etag, assetVersion };
    }
    return { conversationId: conv || null, found: false, hasData: false, design, etag, assetVersion };
  }

  const st = await statOf(path);
  if (st.size < 0) {
    const etag = `${conv}|missing|${designKey}|${assetVersion}`;
    return { conversationId: conv, found: false, hasData: false, design, etag, assetVersion };
  }

  const etag = `${conv}|${st.mtime}:${st.size}:${st.ino}|${designKey}|${assetVersion}|${liveModelLimitsKey}`;
  if (data.etag && data.etag === etag) {
    return { conversationId: conv, found: true, unchanged: true, etag, assetVersion };
  }

  const analyzed = await analyzeCached(path, st);
  const isActive = Boolean(analyzed.isActive) && (Date.now() - st.mtime <= 3 * 60 * 1000);
  const hasLiveLimits = Object.keys(liveModelLimits).length > 0;
  const modelLimit = hasLiveLimits
    ? detectModelLimit(analyzed.model, liveModelLimits)
    : analyzed.modelLimit;
  const models = hasLiveLimits
    ? (analyzed.models || []).map((m) => ({ ...m, limit: detectModelLimit(m.id, liveModelLimits) }))
    : analyzed.models;

  return {
    conversationId: conv,
    found: true,
    etag,
    assetVersion,
    design,
    ...analyzed,
    modelLimit,
    models,
    isActive,
  };
}, 'GET');

// Per-transcript usage summary cache and 5s aggregation snapshot cache.
const USAGE_TTL_MS = 5000;
const usageFileCache = new Map(); // path -> { key, summary }
let usageSnapshot = { at: 0, summaries: [] };
let usageInFlight = null;

async function collectAllUsageSummaries(force = false) {
  const now = Date.now();
  if (!force && usageSnapshot.at > 0 && now - usageSnapshot.at < USAGE_TTL_MS) {
    return usageSnapshot.summaries;
  }
  if (usageInFlight) return usageInFlight;

  usageInFlight = (async () => {
    const seen = new Set();
    const targets = [];
    for (const appData of await findAppDataDirs()) {
      const brainDir = join(appData, 'brain');
      for (const convId of await safeReaddir(brainDir)) {
        if (!ID_RE.test(convId) || seen.has(convId)) continue;
        seen.add(convId);
        targets.push({ convId, path: transcriptPath(appData, convId) });
      }
    }

    const summaries = [];
    const CONCURRENCY = 8;
    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      const batch = targets.slice(i, i + CONCURRENCY);
      const batchResults = await Promise.all(
        batch.map(async ({ convId, path: p }) => {
          const st = await statOf(p);
          if (st.size < 0) return null;
          const key = `${st.mtime}:${st.size}:${st.ino}`;
          const hit = usageFileCache.get(p);
          if (hit && hit.key === key) {
            return hit.summary;
          }
          try {
            const text = await readFile(p, 'utf-8');
            const summary = extractUsageSummary(text, convId);
            usageFileCache.delete(p);
            usageFileCache.set(p, { key, summary });
            if (usageFileCache.size > 512) {
              usageFileCache.delete(usageFileCache.keys().next().value);
            }
            return summary;
          } catch {
            return null;
          }
        }),
      );
      for (const s of batchResults) {
        if (s) summaries.push(s);
      }
    }

    usageSnapshot = { at: Date.now(), summaries };
    return summaries;
  })();

  try {
    return await usageInFlight;
  } finally {
    usageInFlight = null;
  }
}

app.api('/api/usage', async (data) => {
  const conv = data.conversationId || app.config.conversationId || '';
  const force = data.force === '1' || data.force === 'true';
  const [{ design }, summaries, assetVersion] = await Promise.all([
    readDesign(),
    collectAllUsageSummaries(force),
    getAssetVersion(),
  ]);
  const aggregated = aggregateUsageWindows(summaries, {
    now: Date.now(),
    activeConvId: conv,
  });
  return {
    ...aggregated,
    assetVersion,
    design,
  };
}, 'GET');

// Live official quota snapshot from RetrieveUserQuotaSummary + GetUserStatus (15s cache).
const QUOTA_TTL_MS = 15000;
let quotaCache = { at: 0, payload: null };
let liveModelLimits = {};
let liveModelLimitsKey = '';

async function callLsRpc(lsAddr, csrf, method) {
  const res = await fetch(
    `http://${lsAddr}/exa.language_server_pb.LanguageServerService/${method}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-codeium-csrf-token': csrf,
      },
      body: '{}',
      signal: AbortSignal.timeout(4000),
    },
  );
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  return res.json();
}

async function fetchLiveQuota(force = false) {
  const now = Date.now();
  if (!force && quotaCache.payload && now - quotaCache.at < QUOTA_TTL_MS) {
    return quotaCache.payload;
  }

  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS || app.config?.lsAddress || '';
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN || app.config?.csrfToken || '';
  if (!lsAddr || !csrf) {
    return {
      available: false,
      reason: 'missing_ls_env',
      fetchedAt: new Date(now).toISOString(),
      groups: [],
      totalModels: 0,
    };
  }

  try {
    const [summaryRes, statusRes] = await Promise.allSettled([
      callLsRpc(lsAddr, csrf, 'RetrieveUserQuotaSummary'),
      callLsRpc(lsAddr, csrf, 'GetUserStatus'),
    ]);
    const summaryRaw = summaryRes.status === 'fulfilled' ? summaryRes.value : null;
    const statusRaw = statusRes.status === 'fulfilled' ? statusRes.value : null;
    if (!summaryRaw && !statusRaw) {
      throw summaryRes.reason || statusRes.reason || new Error('Quota RPC failed');
    }
    const normalized = normalizeQuotaSummary(summaryRaw, statusRaw, now);
    if (normalized.modelLimits && typeof normalized.modelLimits === 'object') {
      liveModelLimits = normalized.modelLimits;
      liveModelLimitsKey = JSON.stringify(liveModelLimits);
    }
    quotaCache = { at: now, payload: normalized };
    return normalized;
  } catch (err) {
    if (quotaCache.payload) {
      return { ...quotaCache.payload, stale: true, error: String(err?.message || err) };
    }
    return {
      available: false,
      reason: String(err?.message || err),
      fetchedAt: new Date(now).toISOString(),
      groups: [],
      totalModels: 0,
    };
  }
}

app.api('/api/quota', async (data) => {
  const force = data.force === '1' || data.force === 'true';
  const [quota, assetVersion] = await Promise.all([
    fetchLiveQuota(force),
    getAssetVersion(),
  ]);
  return { ...quota, assetVersion };
}, 'GET');

// Bounded LRU cache for full-transcript Inspector index (reads transcript_full.jsonl only on demand).
const inspectorCache = new Map(); // path -> { key, index }
async function loadInspectorCached(path, st) {
  const key = `${st.mtime}:${st.size}:${st.ino}`;
  const hit = inspectorCache.get(path);
  if (hit && hit.key === key) {
    inspectorCache.delete(path);
    inspectorCache.set(path, hit);
    return hit.index;
  }
  const text = await readFile(path, 'utf-8');
  const index = extractInspectorIndex(text);
  inspectorCache.delete(path);
  inspectorCache.set(path, { key, index });
  if (inspectorCache.size > 3) inspectorCache.delete(inspectorCache.keys().next().value);
  return index;
}

app.api('/api/steps', async (data) => {
  const conv = data.conversationId || app.config.conversationId || '';
  const loc = await locateFullTranscript(conv);
  if (!loc) {
    return {
      found: false,
      conversationId: conv || null,
      items: [],
      counts: { all: 0, user: 0, assistant: 0, tool: 0, system: 0 },
    };
  }
  const st = await statOf(loc.path);
  if (st.size < 0) {
    return {
      found: false,
      conversationId: conv || null,
      items: [],
      counts: { all: 0, user: 0, assistant: 0, tool: 0, system: 0 },
    };
  }
  const etag = `${conv}|${st.mtime}:${st.size}:${st.ino}`;
  const index = await loadInspectorCached(loc.path, st);
  const result = queryInspectorSteps(index, {
    kind: data.kind,
    scope: data.scope,
    q: data.q,
    order: data.order,
    offset: Number(data.offset) || 0,
    limit: Number(data.limit) || 40,
  });
  return {
    found: true,
    conversationId: conv,
    source: loc.source,
    etag,
    ...result,
  };
}, 'GET');

app.api('/api/step', async (data) => {
  const conv = data.conversationId || app.config.conversationId || '';
  const rowId = data.rowId !== undefined && data.rowId !== '' ? Number(data.rowId) : NaN;
  const stepIndex = data.stepIndex !== undefined && data.stepIndex !== '' ? Number(data.stepIndex) : NaN;
  const maxChars = Number(data.maxChars) || 60000;
  if (!Number.isFinite(rowId) && !Number.isFinite(stepIndex)) {
    return { found: false, conversationId: conv || null, step: null };
  }
  const loc = await locateFullTranscript(conv);
  if (!loc) {
    return { found: false, conversationId: conv || null, step: null };
  }
  const st = await statOf(loc.path);
  if (st.size < 0) {
    return { found: false, conversationId: conv || null, step: null };
  }
  const index = await loadInspectorCached(loc.path, st);
  const step = getInspectorStepDetail(index, { rowId, stepIndex }, maxChars);
  return {
    found: Boolean(step),
    conversationId: conv,
    source: loc.source,
    etag: `${conv}|${st.mtime}:${st.size}:${st.ino}`,
    step,
  };
}, 'GET');

await app.run();
