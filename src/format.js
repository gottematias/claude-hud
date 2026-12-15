'use strict';

const ESC = '\x1b[';
const C = Object.freeze({
  reset: `${ESC}0m`,
  bold: `${ESC}1m`,
  red: `${ESC}31m`,
  green: `${ESC}32m`,
  yellow: `${ESC}33m`,
  blue: `${ESC}34m`,
  magenta: `${ESC}35m`,
  cyan: `${ESC}36m`,
  gray: `${ESC}90m`,
});

const ANSI_PATTERN = /\x1b\[[0-9;]*m/g;

/** Removes ANSI SGR sequences so visible width can be measured. */
function stripAnsi(str) {
  return str ? String(str).replace(ANSI_PATTERN, '') : '';
}

/** Visible length in UTF-16 units; astral emoji count 2, matching their 2 terminal cells. */
function visibleLength(str) {
  return stripAnsi(str).length;
}

/** Pads to `targetLen` visible characters, ignoring ANSI codes. */
function padVisible(str, targetLen, align = 'left') {
  const diff = Math.max(0, targetLen - visibleLength(str));
  if (diff === 0) return str;
  if (align === 'right') return ' '.repeat(diff) + str;
  if (align === 'center') {
    const left = Math.floor(diff / 2);
    return ' '.repeat(left) + str + ' '.repeat(diff - left);
  }
  return str + ' '.repeat(diff);
}

/** Clips plain (ANSI-free) text to `max` visible characters, ending with an ellipsis. */
function truncate(text, max) {
  const s = String(text ?? '');
  if (max <= 0) return '';
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}

/**
 * Progress bar that shifts green -> yellow -> red as usage crosses thresholds.
 */
function makeBar(percent, width = 8, yellowAt = 75, redAt = 90) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  let filled = Math.round((p / 100) * width);
  if (p > 0 && filled === 0) filled = 1;
  const color = p >= redAt ? C.red : p >= yellowAt ? C.yellow : C.green;
  return `${color}${'█'.repeat(filled)}${C.gray}${'░'.repeat(Math.max(0, width - filled))}${C.reset}`;
}

/** Compact token counts: 999, 14.5k, 1.0M. */
function formatTokens(count) {
  const n = Number(count) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return `${Math.round(n)}`;
}

/** Elapsed seconds as 18s, 4m, 1h 24m, 2d 5h. */
function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s < 60) return `${s}s`;
  const totalMinutes = Math.floor(s / 60);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** Countdown to a quota reset; empty when there is nothing left to wait for. */
function formatReset(seconds) {
  const s = Math.floor(Number(seconds) || 0);
  if (s <= 0) return '';
  if (s < 60) return '<1m';
  return formatDuration(s);
}

module.exports = {
  C,
  stripAnsi,
  visibleLength,
  padVisible,
  truncate,
  makeBar,
  formatTokens,
  formatDuration,
  formatReset,
};
