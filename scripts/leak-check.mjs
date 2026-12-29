#!/usr/bin/env node
// Fails if tracked files or the build output carry anything that must not ship:
// data files, local paths, e-mail addresses, or identifiers from the licensed data.
// Usage: node scripts/leak-check.mjs --ids <file>   (one identifier per line; kept outside the repo; or LEAK_IDS_FILE)
//        node scripts/leak-check.mjs --no-ids       (structural checks only; says so)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { userInfo } from 'node:os';

const args = process.argv.slice(2);
const idsFile = args.includes('--ids') ? args[args.indexOf('--ids') + 1] : process.env.LEAK_IDS_FILE;
const noIds = args.includes('--no-ids');
if (!noIds && !idsFile) {
  console.error('LEAK CHECK NOT RUN: no identifier file. Pass --ids <file> or set LEAK_IDS_FILE to the list of licensed identifiers kept outside this repository. To run the structural checks alone, pass --no-ids (licensed identifiers will NOT be checked).');
  process.exit(2);
}
if (!noIds && !existsSync(idsFile)) {
  console.error(`LEAK CHECK NOT RUN: identifier file not found: ${idsFile}`);
  process.exit(2);
}
const ids = noIds ? [] : String(readFileSync(idsFile, 'utf8')).split('\n').map((s) => s.trim()).filter((s) => s.length >= 5);
if (!noIds && ids.length === 0) {
  console.error(`LEAK CHECK NOT RUN: identifier file is empty: ${idsFile}`);
  process.exit(2);
}

// The check reads git's file list and the commit history, so it only runs inside a git repository.
const inGit = (() => {
  try { return execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() === 'true'; } catch { return false; }
})();
if (!inGit) {
  console.error('LEAK CHECK NOT RUN: this directory is not a git repository. The check reads the tracked files and the commit history, so it needs a clone of the repository, not a copy without history (for example a ZIP download).');
  process.exit(2);
}

const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }) : []);
const files = [...tracked, ...walk('dist'), ...walk('dist-hosted'), ...walk('dist-hosted-plain')].filter((f) => existsSync(f) && f !== 'package-lock.json' && f !== 'scripts/leak-check.mjs');

const badExt = /\.(zst|jsonl|parquet|sqlite|duckdb|csv)$/i;
const patterns = [
  [/\/Users\/[A-Za-z0-9._-]+/, 'local path'],
  [new RegExp(`\\b${userInfo().username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`), 'local username'],
  [/[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com)[A-Za-z0-9.-]+\.[a-z]{2,}/, 'e-mail address'],
  [/stl-hackathon-2026-grid-starter\/(lol|meta)\//, 'licensed data path'],
];

const problems = [];
for (const f of files) {
  if (badExt.test(f) && !/^(samples|riot)\//.test(f)) problems.push(`${f}: data file extension`);
  const text = String(readFileSync(f, 'utf8'));
  for (const [re, label] of patterns) if (re.test(text)) problems.push(`${f}: ${label}`);
  for (const id of ids) if (text.includes(id)) { problems.push(`${f}: identifier from licensed data`); break; }
}
let history = '';
try {
  // Every line ever added or removed, plus commit messages. Git's own lines (commit ids, index
  // hashes, hunk headers) are left out: a short numeric identifier can match a hash by chance.
  history = execFileSync('git', ['log', '-p', '--all', '--no-color'], { encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\n')
    .filter((l) => (/^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l)) || l.startsWith('    '))
    .join('\n');
} catch { /* no commits yet */ }
for (const id of ids) if (history.includes(id)) { problems.push('git history: identifier from licensed data'); break; }

if (problems.length) { console.error(`LEAK CHECK FAILED (${problems.length})\n` + problems.join('\n')); process.exit(1); }
if (noIds) console.log(`structural checks passed on ${files.length} files (data files, local paths, e-mail addresses). LICENSED IDENTIFIERS WERE NOT CHECKED (--no-ids).`);
else console.log(`leak check passed: ${files.length} files, ${ids.length} licensed identifiers checked (files and git history)`);
