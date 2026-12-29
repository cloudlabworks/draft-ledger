import type { BoardData } from '../../ui/sample';
import { seriesFromOwnCsv } from './parse';

/**
 * Turn the text of a team's own CSV into board data: the latest series on the board, earlier
 * ones as history. Without a name list, the names in the file itself are the known names.
 */
export function ownBoardData(text: string, names?: readonly string[]): BoardData {
  const { series, problems } = seriesFromOwnCsv(text);
  const shown = series[series.length - 1];
  if (!shown) throw new Error(problems[0] ?? 'No series found in the file.');
  const note = problems.length ? ` ${problems.length} problem${problems.length > 1 ? 's' : ''}: ${problems.slice(0, 3).join(' ')}` : '';
  return {
    kind: 'own',
    champions: names ?? [...new Set(series.flatMap((s) => s.games.flatMap((g) => [...g.picks, ...g.bans].map((p) => p.champion))))].sort(),
    series: shown,
    history: series.slice(0, -1),
    sourceLabel: `Your own file, read in this tab only: ${series.length} series. Nothing was uploaded.${note}`,
  };
}
