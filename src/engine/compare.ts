import { buildLedger, normalizeChampion } from './ledger';
import type { Ranker } from './rankers';
import type { PlayerId, Series } from './types';

export interface Segment {
  /** Picks scored. */
  n: number;
  /** Hits by short-list length. */
  hits: Record<number, number>;
}

export interface RankerScore {
  name: string;
  /** Series before the split date. Anything tuned must be tuned here. */
  earlier: Segment;
  /** Series on or after the split date: held out. */
  heldOut: Segment;
}

export interface CompareOptions {
  ks: number[];
  minHistory: number;
  /** Series dated on or after this are held out. Omit to put everything in `earlier`. */
  heldOutFrom?: string;
}

const byDate = (a: Series, b: Series): number => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);

/** The date at which the last `1 - fraction` of series (in date order) begins. */
export function splitDate(series: readonly Series[], fraction: number): string | undefined {
  const ordered = [...series].sort(byDate);
  return ordered[Math.floor(ordered.length * fraction)]?.date;
}

/**
 * Score several rankers on exactly the same picks: game 2 onward, players with at least
 * `minHistory` earlier games. Walks forward in date order, so every list is built only
 * from series that came before the one being predicted.
 */
export function compareRankers(allSeries: readonly Series[], rankers: readonly Ranker[], options: CompareOptions): RankerScore[] {
  const maxK = Math.max(...options.ks);
  const seg = (): Segment => ({ n: 0, hits: Object.fromEntries(options.ks.map((k) => [k, 0])) });
  const scores: RankerScore[] = rankers.map((r) => ({ name: r.name, earlier: seg(), heldOut: seg() }));
  const gamesPlayed = new Map<PlayerId, number>();

  for (const series of [...allSeries].sort(byDate)) {
    const held = options.heldOutFrom !== undefined && series.date >= options.heldOutFrom;
    const ledger = buildLedger(series);
    const at = Date.parse(series.date);
    for (const game of [...series.games].sort((a, b) => a.number - b.number)) {
      if (game.number < 2) continue;
      const locks = ledger.games.find((g) => g.game === game.number)?.lockedFor;
      if (!locks) continue;
      for (const pick of game.picks) {
        if ((gamesPlayed.get(pick.player) ?? 0) < options.minHistory) continue;
        const locked = locks[pick.team] ?? new Set<string>();
        const actual = normalizeChampion(pick.champion);
        rankers.forEach((ranker, i) => {
          const target = held ? (scores[i] as RankerScore).heldOut : (scores[i] as RankerScore).earlier;
          const position = ranker.rank({ player: pick.player, locked, at }, maxK).indexOf(actual);
          target.n += 1;
          for (const k of options.ks) if (position >= 0 && position < k) target.hits[k] = (target.hits[k] ?? 0) + 1;
        });
      }
    }
    for (const game of series.games) for (const p of game.picks) gamesPlayed.set(p.player, (gamesPlayed.get(p.player) ?? 0) + 1);
    for (const ranker of rankers) ranker.observe(series);
  }
  return scores;
}
