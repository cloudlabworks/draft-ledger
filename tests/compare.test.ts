import { describe, expect, it } from 'vitest';
import { backtest } from '../src/engine/backtest';
import { compareRankers, splitDate } from '../src/engine/compare';
import { boardRanker, naiveRanker, peerRecentRanker } from '../src/engine/rankers';
import { generateSeries } from '../src/engine/synthetic';

const data = generateSeries({ seed: 7, teams: 6, series: 120, championsPerRole: 16, poolSize: 7 });

describe('compareRankers', () => {
  it('agrees with backtest() for the board and the history-only list', () => {
    const old = backtest(data, { k: 3, minHistory: 10 });
    const [naive, board] = compareRankers(data, [naiveRanker(), boardRanker()], { ks: [3], minHistory: 10 });
    expect(board?.earlier.n).toBe(old.overall.n);
    expect(board?.earlier.hits[3]).toBe(old.overall.boardHits);
    expect(naive?.earlier.hits[3]).toBe(old.overall.naiveHits);
  });

  it('splits by date and scores every ranker on the same picks', () => {
    const from = splitDate(data, 0.7);
    const scores = compareRankers(data, [naiveRanker(), boardRanker(), peerRecentRanker(30)], { ks: [1, 3], minHistory: 10, heldOutFrom: from });
    const ns = scores.map((s) => [s.earlier.n, s.heldOut.n]);
    expect(new Set(ns.map(String)).size).toBe(1);
    expect(scores[0]?.heldOut.n).toBeGreaterThan(0);
    for (const s of scores) expect(s.heldOut.hits[1]).toBeLessThanOrEqual(s.heldOut.hits[3] as number);
  });

  it('the peer ranker never offers a locked champion and only uses the window', () => {
    const r = peerRecentRanker(10);
    r.observe({ id: 'a', date: '2026-01-01', teams: ['A', 'B'], bestOf: 5, mode: 'hard', games: [{ number: 1, sides: { blue: 'A', red: 'B' }, bans: [], picks: [{ team: 'A', player: 'p', role: 'mid', champion: 'old' }] }] });
    r.observe({ id: 'b', date: '2026-02-01', teams: ['A', 'B'], bestOf: 5, mode: 'hard', games: [{ number: 1, sides: { blue: 'A', red: 'B' }, bans: [], picks: [{ team: 'A', player: 'p', role: 'mid', champion: 'x' }, { team: 'A', player: 'p', role: 'mid', champion: 'y' }] }] });
    const at = Date.parse('2026-02-05');
    expect(r.rank({ player: 'p', locked: new Set(['x']), at }, 5)).toEqual(['y']);
    expect(r.rank({ player: 'nobody', locked: new Set(), at }, 5)).toEqual([]);
  });
});
