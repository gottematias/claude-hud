#!/usr/bin/env node
'use strict';

/**
 * Claude Code status line entrypoint.
 * Claude Code pipes a JSON payload to stdin; we print the HUD to stdout.
 * Never throws: any failure degrades to an empty-payload render.
 */

const fs = require('node:fs');
const { render } = require('../src/render');
const { resolveBranch } = require('../src/git');
const { resolveCwd } = require('../src/metrics');

// Claude Code pads the status line by 2 columns on each side.
const PADDING = 4;
const DEFAULT_COLUMNS = 120;

function resolveColumns() {
  const fromEnv = Number.parseInt(process.env.COLUMNS ?? '', 10);
  const raw = fromEnv > 0 ? fromEnv : process.stdout.columns || DEFAULT_COLUMNS;
  return Math.max(1, raw - PADDING);
}

function readPayload() {
  try {
    const input = fs.readFileSync(0, 'utf8');
    return input.trim() ? JSON.parse(input) : {};
  } catch {
    return {};
  }
}

function main() {
  const payload = readPayload();
  let branch = '';
  try {
    branch = resolveBranch(resolveCwd(payload));
  } catch {
    /* branch is optional */
  }
  process.stdout.write(render(payload, { columns: resolveColumns(), branch }));
}

main();
