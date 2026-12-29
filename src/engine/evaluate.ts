import { compareRankers, splitDate } from './compare';
import type { RankerScore } from './compare';
import { boardRanker, naiveRanker, peerRecentRanker } from './rankers';
import type { Series } from './types';

export interface Evaluation {
  heldOutFrom: string | undefined;
  windowsTried: number[];
  /** Peer window chosen on the earlier series only. */
  windowDays: number;
  scores: RankerScore[];
}

/**
 * Compare the three short lists on a set of series. The peer window is chosen on the
 * earlier `fraction` of series; the rest is held out and never used for choosing anything.
 */
export function evaluate(series: readonly Series[], fraction = 0.7, windows: number[] = [14, 30, 60, 120]): Evaluation {
  const heldOutFrom = splitDate(series, fraction);
  const options = { ks: [1, 3, 5], minHistory: 10, ...(heldOutFrom ? { heldOutFrom } : {}) };
  const tune = compareRankers(series, windows.map((w) => peerRecentRanker(w)), options);
  let best = 0;
  tune.forEach((t, i) => { if ((t.earlier.hits[3] ?? 0) > ((tune[best] as RankerScore).earlier.hits[3] ?? 0)) best = i; });
  const windowDays = windows[best] as number;
  return { heldOutFrom, windowsTried: windows, windowDays, scores: compareRankers(series, [naiveRanker(), boardRanker(), peerRecentRanker(windowDays)], options) };
}
