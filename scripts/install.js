#!/usr/bin/env node
'use strict';

/**
 * Installer for the claude-hud status line.
 *
 *   node scripts/install.js              install into ~/.claude (or $CLAUDE_CONFIG_DIR)
 *   node scripts/install.js --uninstall  restore the previous statusLine and remove the runtime
 *   node scripts/install.js --node <cmd> command used to launch Node (default: node)
 *
 * The runtime is copied to <configDir>/hud so the status line keeps working
 * independently of where this repository lives.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const RUNTIME_DIRS = ['bin', 'src'];
const RUNTIME_SUBDIR = 'hud';
const PREVIOUS_FILE = 'previous-statusline.json';
const MARKER = `${RUNTIME_SUBDIR}/bin/hud.js`;

function defaultConfigDir() {
  const fromEnv = process.env.CLAUDE_CONFIG_DIR?.trim();
  if (fromEnv) return fromEnv.startsWith('~') ? path.join(os.homedir(), fromEnv.slice(1)) : fromEnv;
  return path.join(os.homedir(), '.claude');
}

const toPosix = (p) => p.split(path.sep).join('/');

function readSettings(settingsPath) {
  if (!fs.existsSync(settingsPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot parse ${settingsPath} (${error.message}). Fix it and run again; nothing was changed.`);
  }
}

function writeSettings(settingsPath, settings) {
  fs.writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`);
}

function isOurs(statusLine) {
  return Boolean(statusLine?.command && toPosix(String(statusLine.command)).includes(MARKER));
}

function backupSettings(settingsPath) {
  if (!fs.existsSync(settingsPath)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = `${settingsPath}.bak-${stamp}`;
  fs.copyFileSync(settingsPath, backupPath);
  return backupPath;
}

/**
 * @param {{configDir?: string, sourceDir?: string, nodeCommand?: string}} [options]
 * @returns {{command: string, backupPath: string|null, runtimeDir: string}}
 */
function install({ configDir = defaultConfigDir(), sourceDir = path.resolve(__dirname, '..'), nodeCommand = 'node' } = {}) {
  const settingsPath = path.join(configDir, 'settings.json');
  const runtimeDir = path.join(configDir, RUNTIME_SUBDIR);

  // Validate before touching anything.
  const settings = readSettings(settingsPath);
  fs.mkdirSync(configDir, { recursive: true });
  const backupPath = backupSettings(settingsPath);

  for (const dir of RUNTIME_DIRS) {
    fs.rmSync(path.join(runtimeDir, dir), { recursive: true, force: true });
    fs.cpSync(path.join(sourceDir, dir), path.join(runtimeDir, dir), { recursive: true });
  }

  // Remember what we replace, but never record our own entry as "previous".
  const previousPath = path.join(runtimeDir, PREVIOUS_FILE);
  if (!isOurs(settings.statusLine) && !fs.existsSync(previousPath)) {
    fs.writeFileSync(previousPath, `${JSON.stringify({ statusLine: settings.statusLine ?? null }, null, 2)}\n`);
  }

  const command = `${nodeCommand} "${toPosix(path.join(runtimeDir, 'bin', 'hud.js'))}"`;
  writeSettings(settingsPath, { ...settings, statusLine: { type: 'command', command } });
  return { command, backupPath, runtimeDir };
}

/**
 * @param {{configDir?: string}} [options]
 */
function uninstall({ configDir = defaultConfigDir() } = {}) {
  const settingsPath = path.join(configDir, 'settings.json');
  const runtimeDir = path.join(configDir, RUNTIME_SUBDIR);
  const previousPath = path.join(runtimeDir, PREVIOUS_FILE);

  const settings = readSettings(settingsPath);
  backupSettings(settingsPath);

  const { statusLine: previous = null } = fs.existsSync(previousPath)
    ? JSON.parse(fs.readFileSync(previousPath, 'utf8'))
    : {};
  const { statusLine: current, ...rest } = settings;
  if (isOurs(current)) {
    writeSettings(settingsPath, previous ? { ...rest, statusLine: previous } : rest);
  }
  fs.rmSync(runtimeDir, { recursive: true, force: true });
}

function main(argv) {
  const nodeIndex = argv.indexOf('--node');
  const nodeCommand = nodeIndex !== -1 ? argv[nodeIndex + 1] : undefined;
  if (nodeIndex !== -1 && !nodeCommand) throw new Error('--node requires a command');

  if (argv.includes('--uninstall')) {
    uninstall();
    process.stdout.write('claude-hud removed. Restart Claude Code to apply.\n');
    return;
  }
  const { command, backupPath } = install({ nodeCommand });
  process.stdout.write(`claude-hud installed.\n  statusLine: ${command}\n`);
  if (backupPath) process.stdout.write(`  backup:     ${backupPath}\n`);
  process.stdout.write('Restart Claude Code to apply.\n');
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  }
}

module.exports = { install, uninstall };
