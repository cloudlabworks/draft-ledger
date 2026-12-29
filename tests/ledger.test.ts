import { describe, expect, it } from 'vitest';
import { buildLedger, isAvailable } from '../src/engine/ledger';
import type { Game, Role, Series } from '../src/engine/types';
import { ROLES } from '../src/engine/types';

const A = 'Alder';
const B = 'Birch';

function game(number: number, a: string[], b: string[], bans: string[] = []): Game {
  const picks = [
    ...a.map((champion, i) => ({ team: A, player: `a-${ROLES[i]}`, role: ROLES[i] as Role, champion })),
    ...b.map((champion, i) => ({ team: B, player: `b-${ROLES[i]}`, role: ROLES[i] as Role, champion })),
  ];
  return { number, sides: { blue: A, red: B }, picks, bans: bans.map((champion) => ({ team: A, champion })) };
}

function series(mode: Series['mode'], games: Game[]): Series {
  return { id: 's1', date: '2026-01-01', teams: [A, B], bestOf: 5, mode, games };
}

describe('buildLedger', () => {
  it('locks nothing before game 1', () => {
    const l = buildLedger(series('hard', [game(1, ['a1'], ['b1'])]));
    expect(l.games[0]?.lockedFor[A]?.size).toBe(0);
    expect(l.violations).toEqual([]);
  });

  it('hard mode locks every earlier pick for both teams', () => {
    const l = buildLedger(series('hard', [game(1, ['a1', 'a2'], ['b1', 'b2']), game(2, ['a3'], ['b3'])]));
    expect([...(l.games[1]?.lockedFor[A] ?? [])].sort()).toEqual(['a1', 'a2', 'b1', 'b2']);
    expect([...(l.games[1]?.lockedFor[B] ?? [])].sort()).toEqual(['a1', 'a2', 'b1', 'b2']);
    expect(l.lockedForNext[A]?.size).toBe(6);
  });

  it('soft mode locks only a team\'s own earlier picks', () => {
    const l = buildLedger(series('soft', [game(1, ['a1'], ['b1'])]));
    expect([...(l.lockedForNext[A] ?? [])]).toEqual(['a1']);
    expect(isAvailable(l, A, 'b1')).toBe(true);
    expect(isAvailable(l, B, 'b1')).toBe(false);
  });

  it('mode none carries nothing over', () => {
    const l = buildLedger(series('none', [game(1, ['a1'], ['b1']), game(2, ['a1'], ['b1'])]));
    expect(l.violations).toEqual([]);
    expect(l.lockedForNext[A]?.size).toBe(0);
  });

  it('recomputes the same games differently for each mode', () => {
    const s = series('hard', [game(1, ['a1'], ['b1']), game(2, ['b1'], ['b2'])]);
    const hard = buildLedger(s);
    const soft = buildLedger({ ...s, mode: 'soft' });
    const none = buildLedger({ ...s, mode: 'none' });
    expect([...hard.games[1]!.lockedFor[A]!].sort()).toEqual(['a1', 'b1']);
    expect([...soft.games[1]!.lockedFor[A]!]).toEqual(['a1']);
    expect([...none.games[1]!.lockedFor[A]!]).toEqual([]);
    expect([...hard.lockedForNext[B]!].sort()).toEqual(['a1', 'b1', 'b2']);
    expect([...soft.lockedForNext[B]!].sort()).toEqual(['b1', 'b2']);
    expect([...none.lockedForNext[B]!]).toEqual([]);
    expect(hard.violations.map((v) => v.kind)).toEqual(['locked-pick']);
    expect(soft.violations).toEqual([]);
    expect(none.violations).toEqual([]);
  });

  it('reports a locked pick, case and space insensitive', () => {
    const l = buildLedger(series('hard', [game(1, ['Aster'], ['b1']), game(2, ['c1'], [' aster '])]));
    expect(l.violations.map((v) => [v.game, v.kind, v.team])).toEqual([[2, 'locked-pick', B]]);
  });

  it('bans do not carry over between games', () => {
    const l = buildLedger(series('hard', [game(1, ['a1'], ['b1'], ['x']), game(2, ['x'], ['b2'])]));
    expect(l.violations).toEqual([]);
  });

  it('reports banned, duplicate and unknown-team picks', () => {
    const g = game(1, ['x', 'y'], ['y'], ['x', 'x']);
    g.picks.push({ team: 'Cedar', player: 'c', role: 'mid', champion: 'z' });
    const kinds = buildLedger(series('hard', [g])).violations.map((v) => v.kind).sort();
    expect(kinds).toEqual(['banned-pick', 'duplicate-ban', 'duplicate-pick', 'unknown-team']);
  });

  it('recalculates later games when an earlier game is edited', () => {
    const g1 = game(1, ['a1'], ['b1']);
    const g2 = game(2, ['a2'], ['b2']);
    const before = buildLedger(series('hard', [g1, g2]));
    expect(before.violations).toEqual([]);
    const edited = { ...g1, picks: g1.picks.map((p) => (p.champion === 'a1' ? { ...p, champion: 'a2' } : p)) };
    const after = buildLedger(series('hard', [edited, g2]));
    expect(after.violations.map((v) => v.kind)).toEqual(['locked-pick']);
  });

  it('ignores picks that have not been entered yet', () => {
    const l = buildLedger(series('hard', [game(1, ['', '', 'a1'], ['', '']), game(2, [''], ['a1'])]));
    expect(l.violations.map((v) => v.kind)).toEqual(['locked-pick']);
    expect([...(l.lockedForNext[A] ?? [])]).toEqual(['a1']);
    expect(l.games[0]?.burned).toEqual(['a1']);
  });

  it('flags games out of sequence', () => {
    const l = buildLedger(series('hard', [game(1, ['a1'], ['b1']), game(3, ['a2'], ['b2'])]));
    expect(l.violations.map((v) => v.kind)).toEqual(['game-order']);
  });
});
