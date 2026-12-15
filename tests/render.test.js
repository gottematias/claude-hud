'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { render } = require('../src/render');
const { stripAnsi } = require('../src/format');

// Terminal cell width: astral emoji take 2 cells, variation selectors none.
const cells = (str) =>
  [...str].reduce((w, ch) => w + (ch.codePointAt(0) > 0xffff ? 2 : ch === '\ufe0f' ? 0 : 1), 0);
const dividerOffsets = (line) => {
  const out = [];
  let w = 0;
  for (const ch of line) {
    if (ch === '│') out.push(w);
    w += cells(ch);
  }
  return out;
};

const NOW = 1_800_000_000_000; // fixed clock (ms)

const payload = {
  cwd: 'C:\\- Git\\claude-hud',
  workspace: { current_dir: 'C:\\- Git\\claude-hud' },
  model: { id: 'claude-opus-5-5', display_name: 'Opus 5.5' },
  effort: { level: 'high' },
  context_window: {
    context_window_size: 200000,
    total_input_tokens: 38200,
    total_output_tokens: 7100,
    current_usage: {
      input_tokens: 3000,
      output_tokens: 500,
      cache_creation_input_tokens: 1000,
      cache_read_input_tokens: 41200,
    },
    used_percentage: 22.6,
  },
  cost: { total_duration_ms: 5_040_000, total_lines_added: 120, total_lines_removed: 30 },
  rate_limits: {
    five_hour: { used_percentage: 18, resets_at: NOW / 1000 + 11400 },
    seven_day: { used_percentage: 34, resets_at: NOW / 1000 + 392000 },
  },
};

const opts = { now: NOW, columns: 120, branch: 'main' };

test('render outputs exactly 3 lines with box connectors', () => {
  const lines = render(payload, opts).split('\n');
  assert.strictEqual(lines.length, 3);
  assert.ok(lines[0].startsWith('\x1b[90m┌─ '));
  assert.ok(lines[1].startsWith('\x1b[90m├─ '));
  assert.ok(lines[2].startsWith('\x1b[90m└─ '));
});

test('line 1 shows project, branch, model with effort, and session duration', () => {
  const l1 = stripAnsi(render(payload, opts).split('\n')[0]);
  assert.ok(l1.includes('claude-hud'));
  assert.ok(l1.includes('main'));
  assert.ok(l1.includes('[Opus 5.5 · 🧠 high]'));
  assert.ok(l1.includes('1h 24m'));
});

test('line 2 shows lines changed, in/out tokens and cache hit ratio', () => {
  const l2 = stripAnsi(render(payload, opts).split('\n')[1]);
  assert.ok(l2.includes('+120'));
  assert.ok(l2.includes('−30'));
  assert.ok(/In:\s+38\.2k/.test(l2));
  assert.ok(/Out:\s+7\.1k/.test(l2));
  // cache read 41200 of (3000 + 1000 + 41200) = 91%
  assert.ok(/Cache:\s+41\.2k\s+\(\s*91%\)/.test(l2));
});

test('line 3 shows context, 5h and weekly quota with reset countdowns', () => {
  const l3 = stripAnsi(render(payload, opts).split('\n')[2]);
  // current context = 3000 + 1000 + 41200 = 45.2k of 200.0k, 22.6% as reported
  assert.ok(/Ctx:\s+45\.2k\/\s*200\.0k\s+\(\s*22\.6%\)/.test(l3));
  assert.ok(/5h:\s+18%/.test(l3));
  assert.ok(l3.includes('3h 10m'));
  assert.ok(/Wk:\s+34%/.test(l3));
  assert.ok(l3.includes('4d 12h'));
});

test('context percentage falls back to computed value when not reported', () => {
  const data = structuredClone(payload);
  delete data.context_window.used_percentage;
  const l3 = stripAnsi(render(data, opts).split('\n')[2]);
  assert.ok(/\(\s*22\.6%\)/.test(l3));
});

test('missing rate limits render as n/a instead of throwing', () => {
  const data = structuredClone(payload);
  delete data.rate_limits;
  const l3 = stripAnsi(render(data, opts).split('\n')[2]);
  assert.ok(/5h:\s+n\/a/.test(l3));
  assert.ok(/Wk:\s+n\/a/.test(l3));
});

test('a quota window already reset shows no countdown', () => {
  const data = structuredClone(payload);
  data.rate_limits.five_hour.resets_at = NOW / 1000 - 60;
  const l3 = stripAnsi(render(data, opts).split('\n')[2]);
  assert.ok(!l3.includes('↻ 3h'));
});

test('empty and null payloads still render 3 lines', () => {
  for (const data of [{}, null, undefined, { context_window: null, cost: null, rate_limits: null }]) {
    const lines = render(data, opts).split('\n');
    assert.strictEqual(lines.length, 3);
  }
});

test('null context_window.current_usage (start of session) renders 0 tokens', () => {
  const data = structuredClone(payload);
  data.context_window.current_usage = null;
  data.context_window.used_percentage = null;
  const out = stripAnsi(render(data, opts));
  assert.ok(/Ctx:\s+0\/\s*200\.0k\s+\(\s*0\.0%\)/.test(out));
  assert.ok(/Cache:\s+0\s+\(\s*0%\)/.test(out));
});

test('the three columns stay aligned: dividers sit at identical visible offsets', () => {
  const lines = render(payload, opts).split('\n').map(stripAnsi);
  const offsets = lines.map(dividerOffsets);
  // line 2 has an extra centered divider inside column 2; compare the outer pair
  assert.deepStrictEqual(offsets[0], offsets[2]);
  assert.ok(offsets[1].includes(offsets[0][0]));
  assert.ok(offsets[1].includes(offsets[0][1]));
});

test('narrow terminals use a compact layout without exceeding the width', () => {
  const lines = render(payload, { ...opts, columns: 80 }).split('\n').map(stripAnsi);
  for (const l of lines) assert.ok(cells(l) <= 80, `line too wide: ${cells(l)}`);
});

// Regression: real sessions report 1M windows and >100k used tokens ("207.5k"),
// which overflowed the first column of line 3 and shifted its dividers.
test('dividers stay aligned for large token counts in every layout', () => {
  const cases = [
    { used: 207_261, limit: 1_000_000, pct: 52 },
    { used: 999_900, limit: 1_000_000, pct: 100 },
    { used: 0, limit: 200_000, pct: 0 },
    { used: 45_200, limit: 200_000, pct: 22.6 },
  ];
  for (const columns of [214, 120, 106, 80]) {
    for (const c of cases) {
      const data = structuredClone(payload);
      data.context_window.context_window_size = c.limit;
      data.context_window.used_percentage = c.pct;
      data.context_window.current_usage = { input_tokens: c.used, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
      data.rate_limits.five_hour = { used_percentage: 100, resets_at: NOW / 1000 + 23 * 3600 + 59 * 60 };
      const lines = render(data, { ...opts, columns }).split('\n').map(stripAnsi);
      const [a, b, d] = lines.map(dividerOffsets);
      assert.deepStrictEqual(a, d, `line 1 vs 3 at ${columns} cols, used=${c.used}`);
      assert.ok(b.includes(a[0]) && b.includes(a[1]), `line 2 at ${columns} cols, used=${c.used}`);
    }
  }
});
