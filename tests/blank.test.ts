import { describe, expect, it } from 'vitest';
import { buildLedger } from '../src/engine/ledger';
import { blankProblem, blankSeries, DEFAULT_BLANK, withNextGame } from '../src/ui/blank';

describe('blank series', () => {
  it('starts with one empty game, ten players, and no violations', () => {
    expect(blankProblem(DEFAULT_BLANK)).toBeNull();
    const s = blankSeries(DEFAULT_BLANK, '2026-12-27');
    expect(s.games.length).toBe(1);
    expect(s.games[0]?.picks.length).toBe(10);
    expect(new Set(s.games[0]?.picks.map((p) => p.player)).size).toBe(10);
    expect(buildLedger(s).violations).toEqual([]);
  });

  it('adds games up to five and keeps the players', () => {
    let s = blankSeries(DEFAULT_BLANK, '2026-12-27');
    for (let i = 0; i < 6; i++) s = withNextGame(s);
    expect(s.games.map((g) => g.number)).toEqual([1, 2, 3, 4, 5]);
    expect(s.games[4]?.picks.map((p) => p.player)).toEqual(s.games[0]?.picks.map((p) => p.player));
    expect(s.games[1]?.sides.blue).toBe('Opponent');
  });

  it('explains what is wrong with a form', () => {
    expect(blankProblem({ ...DEFAULT_BLANK, teamB: ' ' })).toMatch(/Both teams/);
    expect(blankProblem({ ...DEFAULT_BLANK, teamB: 'our TEAM' })).toMatch(/different names/);
    expect(blankProblem({ ...DEFAULT_BLANK, playersA: 'a, b, c' })).toMatch(/exactly five players.*found 3/);
    expect(blankProblem({ ...DEFAULT_BLANK, playersB: 'a, b, c, d, A' })).toMatch(/same player twice/);
  });
});
