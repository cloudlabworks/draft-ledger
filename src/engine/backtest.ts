import { buildLedger, normalizeChampion } from './ledger';
import { PlayerHistory } from './pool';
import type { Series } from './types';

export interface BacktestOptions {
  /** Length of the short list offered for each pick. */
  k: number;
  /** Skip picks by players with fewer recorded games than this before the series. */
  minHistory: number;
}

export interface BacktestBucket {
  /** Picks scored. Every rate below is out of this number. */
  n: number;
  /** Short list from the player's history with series lockouts removed. */
  boardHits: number;
  /** Short list from the player's history alone, as if nothing were locked. */
  naiveHits: number;
  /** Slots on the naive list wasted on champions that were locked. */
  naiveLockedSlots: number;
}

export interface BacktestResult {
  options: BacktestOptions;
  seriesScored: number;
  /** Picks left out because the player had too little history. */
  skippedThinHistory: number;
  overall: BacktestBucket;
  /** Keyed by game number; game 1 is never scored because nothing is locked yet. */
  byGame: Record<number, BacktestBucket>;
}

const emptyBucket = (): BacktestBucket => ({ n: 0, boardHits: 0, naiveHits: 0, naiveLockedSlots: 0 });

/**
 * Replay series in date order. For each pick from game 2 onward, ask whether the
 * champion the player actually picked was on a k-long short list built only from
 * series that finished earlier. Two lists are scored on the same picks:
 * the board (history minus what the series has burned) and a naive one (history only).
 */
export function backtest(allSeries: readonly Series[], options: BacktestOptions): BacktestResult {
  const ordered = [...allSeries].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const history = new PlayerHistory();
  const result: BacktestResult = { options, seriesScored: 0, skippedThinHistory: 0, overall: emptyBucket(), byGame: {} };

  for (const series of ordered) {
    const ledger = buildLedger(series);
    let scoredHere = false;
    for (const game of [...series.games].sort((a, b) => a.number - b.number)) {
      if (game.number < 2) continue;
      const locks = ledger.games.find((g) => g.game === game.number)?.lockedFor;
      if (!locks) continue;
      for (const pick of game.picks) {
        if (history.gamesFor(pick.player) < options.minHistory) {
          result.skippedThinHistory += 1;
          continue;
        }
        const locked = locks[pick.team] ?? new Set<string>();
        const actual = normalizeChampion(pick.champion);
        const naive = history.pool(pick.player).slice(0, options.k).map((e) => e.champion);
        const board = history.remaining(pick.player, locked).slice(0, options.k).map((e) => e.champion);
        const bucket = (result.byGame[game.number] ??= emptyBucket());
        for (const b of [bucket, result.overall]) {
          b.n += 1;
          if (board.includes(actual)) b.boardHits += 1;
          if (naive.includes(actual)) b.naiveHits += 1;
          b.naiveLockedSlots += naive.filter((c) => locked.has(c)).length;
        }
        scoredHere = true;
      }
    }
    if (scoredHere) result.seriesScored += 1;
    history.add(series);
  }
  return result;
}

/** Hit rate as a fraction, or null when nothing was scored. */
export function rate(hits: number, n: number): number | null {
  return n === 0 ? null : hits / n;
}
