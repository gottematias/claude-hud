'use strict';

const path = require('node:path');

/** Returns a finite number or null (null, '', NaN and non-numerics all map to null). */
function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function obj(value) {
  return value && typeof value === 'object' ? value : {};
}

function clampPct(p) {
  return Math.max(0, Math.min(100, p));
}

/** Project folder name from the workspace, tolerating Windows and POSIX separators. */
function resolveProject(data) {
  const dir = data.workspace?.current_dir || data.workspace?.project_dir || data.cwd || '';
  return typeof dir === 'string' && dir ? path.win32.basename(dir) : '';
}

/** Directory used to look up the git branch. */
function resolveCwd(data) {
  const dir = data.workspace?.current_dir || data.cwd || '';
  return typeof dir === 'string' ? dir : '';
}

/** "Opus 5.5" plus the effort level when Claude Code reports one. */
function resolveModel(data) {
  const name = data.model?.display_name || data.model?.id || 'Claude';
  const effort = data.effort?.level;
  return { name: String(name), effort: typeof effort === 'string' ? effort : '' };
}

/**
 * Context window health. `used` is what the next request will carry
 * (fresh input + cache creation + cache read), not the session total.
 */
function resolveContext(data) {
  const cw = obj(data.context_window);
  const usage = obj(cw.current_usage);
  const used =
    (num(usage.input_tokens) ?? 0) +
    (num(usage.cache_creation_input_tokens) ?? 0) +
    (num(usage.cache_read_input_tokens) ?? 0);
  const limit = num(cw.context_window_size) ?? 0;
  const reported = num(cw.used_percentage);
  const percent = clampPct(reported ?? (limit > 0 ? (used / limit) * 100 : 0));
  return { used, limit, percent };
}

/** Session token totals plus the cache-read share of the latest request. */
function resolveTokens(data) {
  const cw = obj(data.context_window);
  const usage = obj(cw.current_usage);
  const cacheRead = num(usage.cache_read_input_tokens) ?? 0;
  const prompt =
    (num(usage.input_tokens) ?? 0) + (num(usage.cache_creation_input_tokens) ?? 0) + cacheRead;
  return {
    input: num(cw.total_input_tokens) ?? 0,
    output: num(cw.total_output_tokens) ?? 0,
    cacheRead,
    cachePercent: prompt > 0 ? Math.round((cacheRead / prompt) * 100) : 0,
  };
}

function resolveSession(data) {
  const cost = obj(data.cost);
  return {
    durationSec: (num(cost.total_duration_ms) ?? 0) / 1000,
    added: num(cost.total_lines_added) ?? 0,
    removed: num(cost.total_lines_removed) ?? 0,
  };
}

/** Epoch seconds (or ms) -> ms; null when unusable. */
function toEpochMs(value) {
  const n = num(value);
  if (n === null) return null;
  return n > 1e12 ? n : n * 1000;
}

/**
 * One rate-limit window. `percent` is null when the window is unavailable;
 * `resetSec` is 0 once the reset moment has passed.
 */
function resolveQuota(window, nowMs) {
  const w = obj(window);
  const used = num(w.used_percentage);
  const resetMs = toEpochMs(w.resets_at);
  return {
    percent: used === null ? null : Math.round(clampPct(used)),
    resetSec: resetMs === null ? 0 : Math.max(0, Math.floor((resetMs - nowMs) / 1000)),
  };
}

module.exports = {
  num,
  resolveProject,
  resolveCwd,
  resolveModel,
  resolveContext,
  resolveTokens,
  resolveSession,
  resolveQuota,
};
