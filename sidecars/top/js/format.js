export const MODEL_COLORS = ['var(--cw-m0)', 'var(--cw-m1)', 'var(--cw-m2)', 'var(--cw-m3)'];

export const modelColor = (idx) => MODEL_COLORS[(Number(idx) || 0) % MODEL_COLORS.length];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function fmtTokens(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, '')}M`;
  if (abs >= 10_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  if (abs >= 1_000) return `${(v / 1_000).toFixed(2).replace(/\.?0+$/, '')}K`;
  return String(Math.round(v));
}

export function fmtExact(n) {
  return Math.round(Number(n) || 0).toLocaleString();
}

export function fmtUsd(usd) {
  const v = Number(usd) || 0;
  if (v >= 100) return `$${v.toFixed(1)}`;
  if (v >= 0.01) return `$${v.toFixed(2)}`;
  if (v > 0) return `$${v.toFixed(3)}`;
  return '$0.00';
}

export function fmtBytes(b) {
  const v = Number(b) || 0;
  if (v >= 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB`;
  if (v >= 1024) return `${(v / 1024).toFixed(1)} KB`;
  return `${v} B`;
}

export function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function fmtCountdown(iso, lang) {
  if (!iso) return '—';
  const ms = Date.parse(iso) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return lang === 'en' ? 'now' : '即将重置';
  const totalMin = Math.ceil(ms / 60000);
  if (totalMin < 1) return '<1m';
  const d = Math.floor(totalMin / (24 * 60));
  const h = Math.floor((totalMin % (24 * 60)) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function fmtClockShort(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return hm;
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

export function roleLabel(role, t) {
  if (role === 'planner') return t.rolePlanner;
  if (role === 'executor') return t.roleExecutor;
  return role;
}

export function paceLabel(pace, t) {
  if (pace === 'full') return t.paceFull;
  if (pace === 'critical') return t.paceCritical;
  if (pace === 'fast') return t.paceFast;
  if (pace === 'low') return t.paceLow;
  return t.paceSteady;
}

export function quotaFillClass(remFrac) {
  if (remFrac <= 0.15) return 'danger';
  if (remFrac <= 0.35) return 'warn';
  return '';
}

export function shortGroupTitle(name) {
  if (/gemini/i.test(name)) return 'Gemini';
  if (/claude/i.test(name) && /gpt/i.test(name)) return 'Claude & GPT';
  return name;
}

export function localBurnForGroup(group, winKey, u) {
  if (!u || !u.windows) return null;
  const win = u.windows[winKey];
  if (!win) return null;
  const groupModelIds = new Set(
    (group.models || [])
      .map((m) => String(m?.modelId || '').toLowerCase())
      .filter(Boolean),
  );
  const matchFn = (m) => {
    const id = String(m.id || '').toLowerCase();
    if (group.familyKey === 'gemini') return id.startsWith('gemini-');
    if (group.familyKey === 'claude_gpt') return id.startsWith('claude-') || id.startsWith('gpt-');
    if (group.familyKey === 'claude') return id.startsWith('claude-');
    if (group.familyKey === 'gpt') return id.startsWith('gpt-');
    return id ? groupModelIds.has(id) : false;
  };
  const matched = (win.byModel || []).filter(matchFn);
  const tokens = matched.reduce((a, m) => a + (m.effectiveTokens || 0), 0);
  const calls = matched.reduce((a, m) => a + (m.calls || 0), 0);
  const costUsd = matched.reduce((a, m) => a + (m.costUsd || 0), 0);
  return { winKey, tokens, calls, costUsd };
}
