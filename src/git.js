'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_DEPTH = 40;

function readTrim(file) {
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    return '';
  }
}

/** Finds the directory that holds HEAD for the repo containing `start`, or ''. */
function findGitDir(start) {
  let dir = path.resolve(start);
  for (let i = 0; i < MAX_DEPTH; i += 1) {
    const dotGit = path.join(dir, '.git');
    let stat = null;
    try {
      stat = fs.statSync(dotGit);
    } catch {
      /* not here, keep walking up */
    }
    if (stat?.isDirectory()) return dotGit;
    if (stat?.isFile()) {
      const match = /^gitdir:\s*(.+)$/m.exec(readTrim(dotGit));
      if (match) return path.resolve(dir, match[1].trim());
    }
    const parent = path.dirname(dir);
    if (parent === dir) return '';
    dir = parent;
  }
  return '';
}

/**
 * Current branch name (or short sha when detached), read straight from
 * .git/HEAD so no git process is spawned. Returns '' when unknown.
 */
function resolveBranch(startDir) {
  if (!startDir || typeof startDir !== 'string') return '';
  const gitDir = findGitDir(startDir);
  if (!gitDir) return '';
  const head = readTrim(path.join(gitDir, 'HEAD'));
  const ref = /^ref:\s*refs\/heads\/(.+)$/.exec(head);
  if (ref) return ref[1];
  return /^[0-9a-f]{7,40}$/i.test(head) ? head.slice(0, 7) : '';
}

module.exports = { resolveBranch };
