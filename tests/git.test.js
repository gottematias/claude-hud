'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { resolveBranch } = require('../src/git');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hud-git-'));
}

test('resolveBranch reads the branch from .git/HEAD, walking up from a subdirectory', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, '.git'));
  fs.writeFileSync(path.join(root, '.git', 'HEAD'), 'ref: refs/heads/feat/x\n');
  fs.mkdirSync(path.join(root, 'a', 'b'), { recursive: true });
  assert.strictEqual(resolveBranch(path.join(root, 'a', 'b')), 'feat/x');
  fs.rmSync(root, { recursive: true, force: true });
});

test('resolveBranch returns a short sha for a detached HEAD', () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, '.git'));
  fs.writeFileSync(path.join(root, '.git', 'HEAD'), '0123456789abcdef0123456789abcdef01234567\n');
  assert.strictEqual(resolveBranch(root), '0123456');
  fs.rmSync(root, { recursive: true, force: true });
});

test('resolveBranch follows a worktree .git file', () => {
  const root = tmp();
  const gitdir = path.join(root, 'main', '.git', 'worktrees', 'wt');
  fs.mkdirSync(gitdir, { recursive: true });
  fs.writeFileSync(path.join(gitdir, 'HEAD'), 'ref: refs/heads/wt-branch\n');
  const wt = path.join(root, 'wt');
  fs.mkdirSync(wt);
  fs.writeFileSync(path.join(wt, '.git'), `gitdir: ${gitdir}\n`);
  assert.strictEqual(resolveBranch(wt), 'wt-branch');
  fs.rmSync(root, { recursive: true, force: true });
});

test('resolveBranch returns empty string outside a repository or for bad input', () => {
  const root = tmp();
  assert.strictEqual(resolveBranch(root), '');
  assert.strictEqual(resolveBranch(undefined), '');
  assert.strictEqual(resolveBranch(''), '');
  fs.rmSync(root, { recursive: true, force: true });
});
