import { describe, expect, it } from 'vitest';
import { shiftByGame } from '../src/engine/shift';
import type { Series } from '../src/engine/types';

const s = (id: string, champs: string[]): Series => ({
  id, date: '2026-01-01', teams: ['A', 'B'], bestOf: 5, mode: 'hard',
  games: champs.map((champion, i) => ({ number: i + 1, sides: { blue: 'A', red: 'B' }, bans: [], picks: [{ team: 'A', player: 'p', role: 'mid' as const, champion }] })),
});

describe('shiftByGame', () => {
  it('counts picks per game number and how many were top champions', () => {
    const cells = shiftByGame([s('1', ['x', 'y', 'z']), s('2', ['x', 'y']), s('3', ['x', 'q'])], 'p', 2);
    // Overall: x 3, y 2, q 1, z 1. Top two are x and y.
    expect(cells.map((c) => [c.game, c.n, c.comfort])).toEqual([[1, 3, 3], [2, 3, 2], [3, 1, 0], [4, 0, 0], [5, 0, 0]]);
  });

  it('returns empty cells for an unknown player', () => {
    expect(shiftByGame([s('1', ['x'])], 'nobody').every((c) => c.n === 0)).toBe(true);
  });
});
