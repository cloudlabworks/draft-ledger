import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const run = (args: string[]) => {
  const env = { ...process.env };
  delete env['LEAK_IDS_FILE'];
  const r = spawnSync(process.execPath, ['scripts/leak-check.mjs', ...args], { encoding: 'utf8', env });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};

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

  it('with --no-ids runs the structural checks and says identifiers were not checked', () => {
    const r = run(['--no-ids']);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/LICENSED IDENTIFIERS WERE NOT CHECKED/);
    expect(r.out).not.toMatch(/leak check passed/);
  });

  it('with an identifier file reports how many identifiers it checked', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-'));
    // Built at run time so the identifier is not written anywhere in the repository.
    writeFileSync(join(dir, 'ids.txt'), `${['absent', 'identifier', String(Date.now())].join('-')}\n`);
    const r = run(['--ids', join(dir, 'ids.txt')]);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/leak check passed: \d+ files, 1 licensed identifiers checked \(files and git history\)/);
  });
});
