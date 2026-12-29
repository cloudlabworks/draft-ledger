import { generateSeries } from '../engine/synthetic';
import type { Series } from '../engine/types';
import { ROLES } from '../engine/types';

export interface BoardData {
  /** Earlier series, used only to build each player's pool. */
  history: Series[];
  /** The series on the board. */
  series: Series;
  /** Shown to the user so nobody mistakes the sample for real matches. */
  sourceLabel: string;
  kind: 'sample' | 'sponsor' | 'own';
  /** Display names for team and player ids, when the ids are not readable. */
  labels?: Record<string, string>;
  /** Names offered while typing and used to flag typos. */
  champions: readonly string[];
}

/** The bundled sample: made-up series from the seeded generator. */
export function sampleData(): BoardData {
  const all = generateSeries({ seed: 20261227, teams: 6, series: 80, championsPerRole: 16, poolSize: 7 });
  const series = all[all.length - 1] as Series;
  const champions = ROLES.flatMap((role) => Array.from({ length: 16 }, (_, i) => `${role}-${String(i + 1).padStart(2, '0')}`));
  return { champions, history: all.slice(0, -1), series, kind: 'sample', sourceLabel: 'Synthetic sample: invented teams, players and champion labels. Not real match data.' };
}
