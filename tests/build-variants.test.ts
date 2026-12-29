import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

function build(outDir: string, flags: Record<string, string>): string {
  const env = { ...process.env, ...flags, DL_OUT_DIR: outDir };
  const r = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { encoding: 'utf8', env });
  if (r.status !== 0) throw new Error(`build failed: ${r.stdout}${r.stderr}`);
  return walk(outDir).map((f) => readFileSync(f, 'utf8')).join('\n');
}

const SPONSOR_MARKS = ['stl-hackathon-2026-grid-starter', 'raw.githubusercontent.com', 'rosters.csv', 'games.csv', 'Load hackathon series', 'Hackathon sponsor data'];
// Three names from the bundled list, assembled here so this file holds no champion name.
const NAME_MARKS = [['Aat', 'rox'], ['Zy', 'ra'], ['Ori', 'anna']].map((p) => p.join(''));

// A copy of the repository without riot/ has no names to bundle; the name checks then only assert absence.
const hasRiot = existsSync('riot/champions.ts');

describe('build variants', () => {
  const full = build('dist-test-full', { DL_SPONSOR_LOADER: '1', DL_RIOT_NAMES: '1' });
  const hosted = build('dist-hosted', { DL_SPONSOR_LOADER: '0', DL_RIOT_NAMES: '1' });
  const plain = build('dist-hosted-plain', { DL_SPONSOR_LOADER: '0', DL_RIOT_NAMES: '0' });

  it('the full build has the sponsor loader and the name list (so the marks below can detect them)', () => {
    for (const m of [...SPONSOR_MARKS, ...(hasRiot ? NAME_MARKS : [])]) expect(full, m).toContain(m);
  });

  it('the hosted build has no sponsor loader code or sponsor repository address', () => {
    for (const m of SPONSOR_MARKS) expect(hosted, m).not.toContain(m);
    for (const m of NAME_MARKS) hasRiot ? expect(hosted, m).toContain(m) : expect(hosted, m).not.toContain(m);
  });

  it('the plain hosted build has neither the sponsor loader nor any bundled champion name', () => {
    for (const m of [...SPONSOR_MARKS, ...NAME_MARKS]) expect(plain, m).not.toContain(m);
    expect(existsSync('dist-hosted-plain/index.html')).toBe(true);
  });
});
