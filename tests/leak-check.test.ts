import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const run = (args: string[]) => {
  const env = { ...process.env };
  delete env['LEAK_IDS_FILE'];
  const r = spawnSync(process.execPath, ['scripts/leak-check.mjs', ...args], { encoding: 'utf8', env });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

// The history checks need this directory to be the root of a git repository. A copy without
// git history (for example a ZIP download) cannot run them, so those two tests are skipped
// there. The script itself is not relaxed: run directly without git it stops and says why (last test).
const isGitRoot = ((): boolean => {
  const inside = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { encoding: 'utf8' });
  if (inside.status !== 0 || inside.stdout.trim() !== 'true') return false;
  // Also require that the repository is this project, not a parent directory's repository.
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  try { return top.status === 0 && realpathSync(top.stdout.trim()) === realpathSync(process.cwd()); } catch { return false; }
})();
const NEEDS_GIT = 'skipped: this copy has no git history; clone the repository to run it';
if (!isGitRoot) console.warn(`leak-check: 2 history tests ${NEEDS_GIT}`);

describe('leak-check.mjs', () => {
  it('refuses to pass when no identifier file is given', () => {
    const r = run([]);
    expect(r.code).toBe(2);
    expect(r.out).toMatch(/LEAK CHECK NOT RUN: no identifier file/);
    expect(r.out).not.toMatch(/passed/);
  });

  it('refuses a missing or empty identifier file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-'));
    expect(run(['--ids', join(dir, 'absent.txt')]).code).toBe(2);
    writeFileSync(join(dir, 'empty.txt'), '\n');
    expect(run(['--ids', join(dir, 'empty.txt')]).out).toMatch(/identifier file is empty/);
  });

  it.skipIf(!isGitRoot)(`with --no-ids runs the structural checks and says identifiers were not checked${isGitRoot ? '' : ` (${NEEDS_GIT})`}`, () => {
    const r = run(['--no-ids']);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/LICENSED IDENTIFIERS WERE NOT CHECKED/);
    expect(r.out).not.toMatch(/leak check passed/);
  });

  it.skipIf(!isGitRoot)(`with an identifier file reports how many identifiers it checked${isGitRoot ? '' : ` (${NEEDS_GIT})`}`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-'));
    // Built at run time so the identifier is not written anywhere in the repository.
    writeFileSync(join(dir, 'ids.txt'), `${['absent', 'identifier', String(Date.now())].join('-')}\n`);
    const r = run(['--ids', join(dir, 'ids.txt')]);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/leak check passed: \d+ files, 1 licensed identifiers checked \(files and git history\)/);
  });

  it('run directly outside a git repository, the script stops, says why, and never reports a pass', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-nogit-'));
    writeFileSync(join(dir, 'ids.txt'), `${['absent', 'identifier', String(Date.now())].join('-')}\n`);
    const env: NodeJS.ProcessEnv = { ...process.env, GIT_CEILING_DIRECTORIES: realpathSync(tmpdir()) };
    delete env['LEAK_IDS_FILE'];
    const r = spawnSync(process.execPath, [resolve('scripts/leak-check.mjs'), '--ids', join(dir, 'ids.txt')], { encoding: 'utf8', env, cwd: dir });
    expect(r.status).toBe(2);
    expect(`${r.stdout}${r.stderr}`).toMatch(/LEAK CHECK NOT RUN: this directory is not a git repository/);
    expect(`${r.stdout}${r.stderr}`).not.toMatch(/leak check passed/);
  });
});
