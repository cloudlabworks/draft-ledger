import { normalizeChampion } from './ledger';
import type { PlayerId, Series } from './types';

export interface ShiftCell {
  /** Game number within a series. */
  game: number;
  /** Picks by this player in that game number across the recorded series. */
  n: number;
  /** How many of those picks were among the player's `topN` most played champions overall. */
  comfort: number;
}

/**
 * How a player's picks move away from their most played champions as a Fearless series
 * goes on. Counts only; callers should show `n` next to any share.
 */
export function shiftByGame(history: readonly Series[], player: PlayerId, topN = 3, maxGame = 5): ShiftCell[] {
  const counts = new Map<string, number>();
  const picks: { game: number; champion: string }[] = [];
  for (const series of history) {
    for (const game of series.games) {
      for (const p of game.picks) {
        if (p.player !== player) continue;
        const champion = normalizeChampion(p.champion);
        counts.set(champion, (counts.get(champion) ?? 0) + 1);
        picks.push({ game: game.number, champion });
      }
    }
  }
  const top = new Set([...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, topN).map(([c]) => c));
  const cells: ShiftCell[] = Array.from({ length: maxGame }, (_, i) => ({ game: i + 1, n: 0, comfort: 0 }));
  for (const p of picks) {
    const cell = cells[p.game - 1];
    if (!cell) continue;
    cell.n += 1;
    if (top.has(p.champion)) cell.comfort += 1;
  }
  return cells;
}
