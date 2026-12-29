import { normalizeChampion } from './ledger';
import { PlayerHistory } from './pool';
import type { Champion, PlayerId, Series } from './types';

export interface PickContext {
  player: PlayerId;
  /** Champions this player's team may not pick in this game. */
  locked: ReadonlySet<Champion>;
  /** Time of the series being predicted, in milliseconds. */
  at: number;
}

/** A way of producing a short list for one pick. It only ever sees series passed to `observe`. */
export interface Ranker {
  name: string;
  rank(ctx: PickContext, k: number): Champion[];
  observe(series: Series): void;
}

/** The player's most played champions, ignoring what the series has burned. */
export function naiveRanker(): Ranker {
  const history = new PlayerHistory();
  return {
    name: 'history only',
    rank: (ctx, k) => history.pool(ctx.player).slice(0, k).map((e) => e.champion),
    observe: (s) => history.add(s),
  };
}

/** The board's list: the player's most played champions with locked ones removed. */
export function boardRanker(): Ranker {
  const history = new PlayerHistory();
  return {
    name: 'history minus locked',
    rank: (ctx, k) => history.remaining(ctx.player, ctx.locked).slice(0, k).map((e) => e.champion),
    observe: (s) => history.add(s),
  };
}

const DAY = 86_400_000;

/**
 * A stronger opponent that also knows the lockouts: what this player and players with
 * overlapping champion pools have picked in the last `windowDays`, locked champions removed.
 * A peer's recent picks count once for every champion the two players have in common;
 * the player's own recent picks count once for every champion in their pool.
 */
export function peerRecentRanker(windowDays: number): Ranker {
  const picks = new Map<PlayerId, Map<Champion, number[]>>();
  return {
    name: `peers, last ${windowDays} days, minus locked`,
    rank(ctx, k) {
      const mine = picks.get(ctx.player);
      if (!mine) return [];
      const cutoff = ctx.at - windowDays * DAY;
      const score = new Map<Champion, number>();
      for (const [other, champs] of picks) {
        let weight = 0;
        if (other === ctx.player) weight = mine.size;
        else for (const c of champs.keys()) if (mine.has(c)) weight += 1;
        if (weight === 0) continue;
        for (const [c, times] of champs) {
          if (ctx.locked.has(c)) continue;
          let recent = 0;
          for (let i = times.length - 1; i >= 0 && (times[i] as number) >= cutoff; i--) recent += 1;
          if (recent > 0) score.set(c, (score.get(c) ?? 0) + weight * recent);
        }
      }
      return [...score.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, k).map(([c]) => c);
    },
    observe(series) {
      const at = Date.parse(series.date);
      for (const game of series.games) {
        for (const p of game.picks) {
          let champs = picks.get(p.player);
          if (!champs) picks.set(p.player, (champs = new Map()));
          const key = normalizeChampion(p.champion);
          const times = champs.get(key);
          if (times) times.push(at);
          else champs.set(key, [at]);
        }
      }
    },
  };
}
