import { describe, expect, it } from 'vitest';
import { backtest, rate } from '../src/engine/backtest';
import { buildLedger } from '../src/engine/ledger';
import { PlayerHistory } from '../src/engine/pool';
import { generateSeries } from '../src/engine/synthetic';
import type { Series } from '../src/engine/types';

function solo(id: string, date: string, champsByGame: string[]): Series {
  return {
    id, date, teams: ['A', 'B'], bestOf: 5, mode: 'hard',
    games: champsByGame.map((champion, i) => ({
      number: i + 1, sides: { blue: 'A', red: 'B' }, bans: [],
      picks: [{ team: 'A', player: 'p', role: 'mid' as const, champion }],
    })),
  };
}

describe('PlayerHistory', () => {
  it('orders by games, then recency, then name, and removes locked champions', () => {
    const h = new PlayerHistory();
    h.add(solo('s1', '2026-01-01', ['x', 'y', 'z']));
    h.add(solo('s2', '2026-01-02', ['x', 'z']));
    expect(h.pool('p').map((e) => [e.champion, e.games])).toEqual([['x', 2], ['z', 2], ['y', 1]]);
    expect(h.remaining('p', new Set(['z'])).map((e) => e.champion)).toEqual(['x', 'y']);
    expect(h.gamesFor('p')).toBe(5);
  });
});

describe('backtest', () => {
  it('scores only game 2 onward, using only earlier series', () => {
    const r = backtest([solo('s1', '2026-01-01', ['x', 'y']), solo('s2', '2026-01-02', ['x', 'y'])], { k: 1, minHistory: 1 });
    // s1 has no history. s2 game 2: history x:1,y:1; x is locked; board offers y (hit); naive offers x by name tie-break, which is locked (miss).
    expect(r.overall.n).toBe(1);
    expect(r.skippedThinHistory).toBe(1);
    expect(r.overall.boardHits).toBe(1);
    expect(r.overall.naiveHits).toBe(0);
  });

  it('the board beats the naive list when the favourite is already burned', () => {
    const past = [solo('s1', '2026-01-01', ['x']), solo('s2', '2026-01-02', ['x']), solo('s3', '2026-01-03', ['y'])];
    const r = backtest([...past, solo('s4', '2026-01-04', ['x', 'y'])], { k: 1, minHistory: 1 });
    expect(r.overall).toEqual({ n: 1, boardHits: 1, naiveHits: 0, naiveLockedSlots: 1 });
  });

  it('rate returns null with no sample', () => {
    expect(rate(0, 0)).toBeNull();
    expect(rate(1, 4)).toBe(0.25);
  });
});

describe('synthetic series', () => {
  const opts = { seed: 20261227, teams: 8, series: 300, championsPerRole: 16, poolSize: 7 };
  const data = generateSeries(opts);

  it('is deterministic and obeys hard Fearless rules', () => {
    expect(generateSeries(opts)).toEqual(data);
    expect(data.flatMap((s) => buildLedger(s).violations)).toEqual([]);
  });

  it('backtest on synthetic data: board at least matches naive, reported with sample size', () => {
    const r = backtest(data, { k: 3, minHistory: 10 });
    const line = (label: string, b: typeof r.overall) =>
      `${label}: n=${b.n} board=${((rate(b.boardHits, b.n) ?? 0) * 100).toFixed(1)}% naive=${((rate(b.naiveHits, b.n) ?? 0) * 100).toFixed(1)}% naive slots wasted on locked=${b.naiveLockedSlots}`;
    console.log(`SYNTHETIC BACKTEST k=3 series scored=${r.seriesScored} skipped (thin history)=${r.skippedThinHistory}`);
    console.log(line('overall', r.overall));
    for (const g of Object.keys(r.byGame).map(Number).sort()) console.log(line(`game ${g}`, r.byGame[g]!));
    expect(r.overall.n).toBeGreaterThan(1000);
    expect(r.overall.boardHits).toBeGreaterThanOrEqual(r.overall.naiveHits);
  });
});
