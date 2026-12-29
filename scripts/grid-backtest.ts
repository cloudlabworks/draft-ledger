// Real-data backtest. Reads the sponsor tables from a directory OUTSIDE this repository
// (GRID_META_DIR) and prints aggregate numbers only. Run: npm run backtest:grid
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { seriesFromGridTables } from '../src/adapters/grid/parse';
import { backtest, rate } from '../src/engine/backtest';
import { compareRankers, splitDate } from '../src/engine/compare';
import { boardRanker, naiveRanker, peerRecentRanker } from '../src/engine/rankers';
import { buildLedger } from '../src/engine/ledger';

const dir = process.env['GRID_META_DIR'];
if (!dir) console.log('SKIPPED: set GRID_META_DIR to a directory outside this repository that holds games.csv and rosters.csv. See DATA.md.');

describe.skipIf(!dir)('backtest on the sponsor tables', () => {
  it('prints aggregates', () => {
    const { series, report } = seriesFromGridTables(readFileSync(join(dir as string, 'games.csv'), 'utf8'), readFileSync(join(dir as string, 'rosters.csv'), 'utf8'));
    const multi = series.filter((s) => s.games.length >= 2);
    const breaking = multi.filter((s) => buildLedger(s).violations.some((v) => v.kind === 'locked-pick')).length;
    const pct = (h: number, n: number) => `${((rate(h, n) ?? 0) * 100).toFixed(1)}%`;
    const out: string[] = [];
    out.push(`LOAD ${JSON.stringify(report)}`);
    out.push(`multi-game series=${multi.length}; with a repeated champion (not hard Fearless)=${breaking}`);
    for (const k of [1, 3, 5]) {
      const r = backtest(series, { k, minHistory: 10 });
      out.push(`k=${k} series scored=${r.seriesScored} picks n=${r.overall.n} skipped thin history=${r.skippedThinHistory} board=${pct(r.overall.boardHits, r.overall.n)} naive=${pct(r.overall.naiveHits, r.overall.n)} naive slots on locked=${r.overall.naiveLockedSlots} of ${r.overall.n * k}`);
      for (const g of Object.keys(r.byGame).map(Number).sort()) {
        const b = r.byGame[g]!;
        out.push(`  k=${k} game ${g}: n=${b.n} board=${pct(b.boardHits, b.n)} naive=${pct(b.naiveHits, b.n)}`);
      }
    }
    // Stronger opponent with a held-out split: the window is chosen on the earlier 70% of series only.
    const from = splitDate(series, 0.7);
    const windows = [14, 30, 60, 120];
    const tune = compareRankers(series, windows.map((w) => peerRecentRanker(w)), { ks: [3], minHistory: 10, heldOutFrom: from });
    const best = windows[tune.map((t) => t.earlier.hits[3] ?? 0).reduce((bi, h, i, a) => (h > (a[bi] as number) ? i : bi), 0)] as number;
    out.push(`SPLIT held out = last 30% of series by date; peer window tried ${windows.join('/')} days on the earlier part: ${tune.map((t) => pct(t.earlier.hits[3] ?? 0, t.earlier.n)).join(' / ')}; chosen ${best}`);
    const scores = compareRankers(series, [naiveRanker(), boardRanker(), peerRecentRanker(best)], { ks: [1, 3, 5], minHistory: 10, heldOutFrom: from });
    for (const sc of scores) {
      out.push(`  ${sc.name}: earlier n=${sc.earlier.n} ${[1, 3, 5].map((k) => `k${k}=${pct(sc.earlier.hits[k] ?? 0, sc.earlier.n)}`).join(' ')} | held out n=${sc.heldOut.n} ${[1, 3, 5].map((k) => `k${k}=${pct(sc.heldOut.hits[k] ?? 0, sc.heldOut.n)}`).join(' ')}`);
    }
    console.log(out.join('\n'));
    expect(series.length).toBeGreaterThan(0);
  });
});
