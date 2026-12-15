'use strict';

const {
  C,
  padVisible,
  truncate,
  makeBar,
  formatTokens,
  formatDuration,
  formatReset,
} = require('./format');
const {
  resolveProject,
  resolveModel,
  resolveContext,
  resolveTokens,
  resolveSession,
  resolveQuota,
} = require('./metrics');

// Visible width of everything around the three columns: "┌─ " + " │ " + " │ ".
const FRAME = 9;

const LAYOUTS = Object.freeze({
  wide: { widths: [38, 38, 34], bar: 8, compactCtx: false },
  medium: { widths: [36, 32, 28], bar: 6, compactCtx: false },
  narrow: { widths: [20, 25, 25], bar: 4, compactCtx: true },
});

function pickLayout(columns) {
  const cols = Number(columns) || 120;
  const fits = (layout) => layout.widths.reduce((a, b) => a + b, FRAME) <= cols;
  if (fits(LAYOUTS.wide)) return LAYOUTS.wide;
  if (fits(LAYOUTS.medium)) return LAYOUTS.medium;
  return LAYOUTS.narrow;
}

function row(connector, cells, widths) {
  const sep = ` ${C.gray}│${C.reset} `;
  const body = cells.map((cell, i) => padVisible(cell, widths[i])).join(sep);
  return `${C.gray}${connector} ${C.reset}${body}`;
}

/** Project and branch, shortening the branch first and the project second. */
function projectSegment(data, branch, max) {
  const name = resolveProject(data) || '(no project)';
  const prefix = '📁 ';
  const branchPrefix = ' ⎇ ';
  const room = max - prefix.length;
  let shownName = name;
  let shownBranch = branch || '';
  if (shownBranch && shownName.length + branchPrefix.length + shownBranch.length > room) {
    const branchRoom = Math.max(4, room - branchPrefix.length - shownName.length);
    shownBranch = truncate(shownBranch, branchRoom);
  }
  const branchCost = shownBranch ? branchPrefix.length + shownBranch.length : 0;
  shownName = truncate(shownName, Math.max(4, room - branchCost));
  const branchText = shownBranch ? `${C.gray}${branchPrefix}${C.reset}${C.magenta}${shownBranch}${C.reset}` : '';
  return `${prefix}${C.cyan}${shownName}${C.reset}${branchText}`;
}

function modelSegment(data, max) {
  const { name, effort } = resolveModel(data);
  const text = truncate(effort ? `${name} · 🧠 ${effort}` : name, max - 2);
  return `${C.cyan}${C.bold}[${text}]${C.reset}`;
}

function quotaSegment(label, quota, layout, yellowAt, redAt) {
  const tag = `${C.cyan}${label}:${C.reset}`;
  if (quota.percent === null) return `${tag} ${C.gray}${'n/a'.padStart(4)}${C.reset}`;
  const reset = formatReset(quota.resetSec);
  const resetText = reset ? ` ${C.gray}↻ ${reset}${C.reset}` : '';
  const pct = `${String(quota.percent).padStart(3)}%`;
  return `${tag} ${pct} [${makeBar(quota.percent, layout.bar, yellowAt, redAt)}]${resetText}`;
}

function contextSegment(ctx, layout) {
  const bar = `[${makeBar(ctx.percent, layout.bar)}]`;
  if (layout.compactCtx) {
    return `${C.cyan}Ctx:${C.reset} ${`${ctx.percent.toFixed(1)}%`.padStart(6)} ${bar}`;
  }
  const used = formatTokens(ctx.used).padStart(6);
  const limit = formatTokens(ctx.limit).padStart(6);
  const pct = `${ctx.percent.toFixed(1)}%`.padStart(6);
  return `${C.cyan}Ctx:${C.reset} ${used}/${limit} (${pct}) ${bar}`;
}

function tokenFlowSegment(tokens, width) {
  const inHalf = Math.floor((width - 1) / 2);
  const outHalf = width - 1 - inHalf;
  const inCell = padVisible(`${C.cyan}In:${C.reset} ${formatTokens(tokens.input).padStart(6)}`, inHalf, 'center');
  const outCell = padVisible(`${C.magenta}Out:${C.reset} ${formatTokens(tokens.output).padStart(6)}`, outHalf, 'center');
  return `${inCell}${C.gray}│${C.reset}${outCell}`;
}

/**
 * Renders the 3-line HUD.
 * @param {object|null|undefined} input statusLine JSON from Claude Code
 * @param {{now?: number, columns?: number, branch?: string}} [options]
 * @returns {string}
 */
function render(input, options = {}) {
  const data = input && typeof input === 'object' ? input : {};
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const layout = pickLayout(options.columns);
  const [w1, w2, w3] = layout.widths;

  const session = resolveSession(data);
  const tokens = resolveTokens(data);
  const ctx = resolveContext(data);

  const line1 = row(
    '┌─',
    [
      projectSegment(data, options.branch, w1),
      modelSegment(data, w2),
      `${C.gray}⏱️ ${formatDuration(session.durationSec)}${C.reset}`,
    ],
    layout.widths
  );

  const changes = session.added || session.removed
    ? `${C.green}+${session.added}${C.reset} ${C.red}−${session.removed}${C.reset}`
    : `${C.gray}+0 −0${C.reset}`;
  const cache = `${C.yellow}⚡ Cache:${C.reset} ${formatTokens(tokens.cacheRead).padStart(6)} (${String(tokens.cachePercent).padStart(3)}%)`;
  const line2 = row('├─', [`✎ ${changes}`, tokenFlowSegment(tokens, w2), cache], layout.widths);

  const limits = data.rate_limits && typeof data.rate_limits === 'object' ? data.rate_limits : {};
  const line3 = row(
    '└─',
    [
      contextSegment(ctx, layout),
      quotaSegment('5h', resolveQuota(limits.five_hour, now), layout, 75, 90),
      quotaSegment('Wk', resolveQuota(limits.seven_day, now), layout, 85, 95),
    ],
    layout.widths
  );

  return `${line1}\n${line2}\n${line3}`;
}

module.exports = { render, pickLayout };
