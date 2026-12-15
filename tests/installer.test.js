'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { install, uninstall } = require('../scripts/install');

const REPO = path.resolve(__dirname, '..');

function setup(settings) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hud-inst-'));
  if (settings !== undefined) {
    fs.writeFileSync(path.join(dir, 'settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
  }
  return dir;
}
const read = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8'));
const cleanup = (dir) => fs.rmSync(dir, { recursive: true, force: true });

test('install copies the runtime and points statusLine at it, keeping other settings', () => {
  const dir = setup({ theme: 'dark', statusLine: { type: 'command', command: 'old-hud' } });
  install({ configDir: dir, sourceDir: REPO });

  const settings = read(dir);
  assert.strictEqual(settings.theme, 'dark');
  assert.strictEqual(settings.statusLine.type, 'command');
  assert.ok(settings.statusLine.command.includes('hud/bin/hud.js'));
  assert.ok(!settings.statusLine.command.includes('\\'), 'command must use forward slashes');
  assert.ok(fs.existsSync(path.join(dir, 'hud', 'bin', 'hud.js')));
  assert.ok(fs.existsSync(path.join(dir, 'hud', 'src', 'render.js')));
  cleanup(dir);
});

test('install backs up settings.json before writing', () => {
  const dir = setup({ statusLine: { type: 'command', command: 'old-hud' } });
  install({ configDir: dir, sourceDir: REPO });
  const backups = fs.readdirSync(dir).filter((f) => f.startsWith('settings.json.bak'));
  assert.strictEqual(backups.length, 1);
  assert.strictEqual(
    JSON.parse(fs.readFileSync(path.join(dir, backups[0]), 'utf8')).statusLine.command,
    'old-hud'
  );
  cleanup(dir);
});

test('install works when settings.json does not exist yet', () => {
  const dir = setup();
  install({ configDir: dir, sourceDir: REPO });
  assert.ok(read(dir).statusLine.command.includes('hud/bin/hud.js'));
  cleanup(dir);
});

test('install is idempotent and never overwrites the saved previous statusLine with our own', () => {
  const dir = setup({ statusLine: { type: 'command', command: 'old-hud' } });
  install({ configDir: dir, sourceDir: REPO });
  install({ configDir: dir, sourceDir: REPO });
  uninstall({ configDir: dir });
  assert.strictEqual(read(dir).statusLine.command, 'old-hud');
  cleanup(dir);
});

test('uninstall restores the previous statusLine and removes the runtime', () => {
  const dir = setup({ theme: 'dark', statusLine: { type: 'command', command: 'old-hud' } });
  install({ configDir: dir, sourceDir: REPO });
  uninstall({ configDir: dir });
  const settings = read(dir);
  assert.strictEqual(settings.theme, 'dark');
  assert.strictEqual(settings.statusLine.command, 'old-hud');
  assert.ok(!fs.existsSync(path.join(dir, 'hud')));
  cleanup(dir);
});

test('uninstall removes statusLine when there was none before install', () => {
  const dir = setup({ theme: 'dark' });
  install({ configDir: dir, sourceDir: REPO });
  uninstall({ configDir: dir });
  assert.strictEqual('statusLine' in read(dir), false);
  cleanup(dir);
});

test('install refuses to touch an unparseable settings.json', () => {
  const dir = setup();
  fs.writeFileSync(path.join(dir, 'settings.json'), '{ not json');
  assert.throws(() => install({ configDir: dir, sourceDir: REPO }), /settings\.json/);
  assert.strictEqual(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8'), '{ not json');
  cleanup(dir);
});
