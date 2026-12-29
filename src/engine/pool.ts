import { normalizeChampion } from './ledger';
import type { Champion, PlayerId, Series } from './types';

export interface PoolEntry {
  champion: Champion;
  /** Games this player has played the champion in the recorded history. */
  games: number;
  /** Date of the most recent of those games. */
  lastPlayed: string;
}

/** What each player has actually played, built only from recorded series. */
export class PlayerHistory {
  private readonly byPlayer = new Map<PlayerId, Map<Champion, PoolEntry>>();

  add(series: Series): void {
    for (const game of series.games) {
      for (const pick of game.picks) {
        const key = normalizeChampion(pick.champion);
        let pool = this.byPlayer.get(pick.player);
        if (!pool) this.byPlayer.set(pick.player, (pool = new Map()));
        const entry = pool.get(key);
        if (entry) {
          entry.games += 1;
          if (series.date > entry.lastPlayed) entry.lastPlayed = series.date;
        } else {
          pool.set(key, { champion: key, games: 1, lastPlayed: series.date });
        }
      }
    }
  }

  /** Total recorded games for a player. */
  gamesFor(player: PlayerId): number {
    let n = 0;
    for (const e of this.byPlayer.get(player)?.values() ?? []) n += e.games;
    return n;
  }

  /** The player's champions, most played first; ties go to the more recent, then by name. */
  pool(player: PlayerId): PoolEntry[] {
    return [...(this.byPlayer.get(player)?.values() ?? [])]
      .map((e) => ({ ...e }))
      .sort((a, b) => b.games - a.games || b.lastPlayed.localeCompare(a.lastPlayed) || a.champion.localeCompare(b.champion));
  }

  /** The pool with everything in `locked` removed: what the player has left in this series. */
  remaining(player: PlayerId, locked: ReadonlySet<Champion>): PoolEntry[] {
    return this.pool(player).filter((e) => !locked.has(e.champion));
  }
}
