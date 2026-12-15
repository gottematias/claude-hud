'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { stripAnsi } = require('../src/format');

const HUD = path.resolve(__dirname, '..', 'bin', 'hud.js');

function run(stdin, env = {}) {
  return spawnSync(process.execPath, [HUD], {
    input: stdin,
    encoding: 'utf8',
    env: { ...process.env, COLUMNS: '124', ...env },
  });
}

test('cli renders 3 lines from a JSON payload on stdin and exits 0', () => {
  const payload = { model: { display_name: 'Opus 5.5' }, cwd: path.resolve(__dirname, '..') };
  const result = run(JSON.stringify(payload));
  assert.strictEqual(result.status, 0);
  const lines = stripAnsi(result.stdout).split('\n');
  assert.strictEqual(lines.length, 3);
  assert.ok(lines[0].includes('Opus 5.5'));
  assert.ok(lines[0].includes('claude-hud'));
});

test('cli survives empty stdin and invalid JSON without a stack trace', () => {
  for (const input of ['', '   ', '{ not json', 'null', '42']) {
    const result = run(input);
    assert.strictEqual(result.status, 0, `exit code for ${JSON.stringify(input)}`);
    assert.strictEqual(result.stderr, '');
    assert.strictEqual(stripAnsi(result.stdout).split('\n').length, 3);
  }
});

test('cli reads the terminal width from COLUMNS (minus the 4-column padding)', () => {
  const lines = stripAnsi(run('{}', { COLUMNS: '84' }).stdout).split('\n');
  for (const l of lines) assert.ok(l.length <= 80, `line is ${l.length} wide`);
});
