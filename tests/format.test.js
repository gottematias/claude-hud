'use strict';

const test = require('node:test');
const assert = require('node:assert');
const {
  stripAnsi,
  padVisible,
  truncate,
  makeBar,
  formatTokens,
  formatDuration,
  formatReset,
} = require('../src/format');

test('makeBar picks green/yellow/red by default thresholds (75 / 90)', () => {
  assert.ok(makeBar(50, 8).startsWith('\x1b[32m'));
  assert.ok(makeBar(74, 8).startsWith('\x1b[32m'));
  assert.ok(makeBar(75, 8).startsWith('\x1b[33m'));
  assert.ok(makeBar(89, 8).startsWith('\x1b[33m'));
  assert.ok(makeBar(90, 8).startsWith('\x1b[31m'));
});

test('makeBar honors custom thresholds', () => {
  assert.ok(makeBar(84, 8, 85, 95).startsWith('\x1b[32m'));
  assert.ok(makeBar(85, 8, 85, 95).startsWith('\x1b[33m'));
  assert.ok(makeBar(95, 8, 85, 95).startsWith('\x1b[31m'));
});

test('makeBar fills proportionally and clamps out-of-range input', () => {
  assert.strictEqual(stripAnsi(makeBar(0, 8)), '░░░░░░░░');
  assert.strictEqual(stripAnsi(makeBar(50, 8)), '████░░░░');
  assert.strictEqual(stripAnsi(makeBar(100, 8)), '████████');
  assert.strictEqual(stripAnsi(makeBar(250, 8)), '████████');
  assert.strictEqual(stripAnsi(makeBar(-5, 8)), '░░░░░░░░');
  assert.strictEqual(stripAnsi(makeBar(NaN, 8)), '░░░░░░░░');
});

test('makeBar shows at least one block for non-zero usage', () => {
  assert.strictEqual(stripAnsi(makeBar(1, 8)), '█░░░░░░░');
});

test('formatTokens uses compact k / M notation', () => {
  assert.strictEqual(formatTokens(0), '0');
  assert.strictEqual(formatTokens(999), '999');
  assert.strictEqual(formatTokens(14500), '14.5k');
  assert.strictEqual(formatTokens(1048576), '1.0M');
  assert.strictEqual(formatTokens(undefined), '0');
});

test('formatDuration renders elapsed seconds compactly', () => {
  assert.strictEqual(formatDuration(18), '18s');
  assert.strictEqual(formatDuration(240), '4m');
  assert.strictEqual(formatDuration(5040), '1h 24m');
  assert.strictEqual(formatDuration(2 * 86400 + 5 * 3600), '2d 5h');
  assert.strictEqual(formatDuration(-3), '0s');
});

test('formatReset renders a countdown and is empty when elapsed', () => {
  assert.strictEqual(formatReset(11400), '3h 10m');
  assert.strictEqual(formatReset(392000), '4d 12h');
  assert.strictEqual(formatReset(30), '<1m');
  assert.strictEqual(formatReset(0), '');
  assert.strictEqual(formatReset(-10), '');
});

test('padVisible pads by visible width, ignoring ANSI codes', () => {
  assert.strictEqual(padVisible('\x1b[31mab\x1b[0m', 5), '\x1b[31mab\x1b[0m   ');
  assert.strictEqual(padVisible('ab', 5, 'right'), '   ab');
  assert.strictEqual(padVisible('ab', 2), 'ab');
});

test('truncate clips by visible width with an ellipsis and keeps ANSI-free text intact', () => {
  assert.strictEqual(truncate('hello', 10), 'hello');
  assert.strictEqual(truncate('hello world', 6), 'hello…');
  assert.strictEqual(truncate('abc', 0), '');
});
