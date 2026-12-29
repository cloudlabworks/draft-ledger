import { parseCsv } from '../../engine/csv';
import type { Game, Series } from '../../engine/types';
import { ROLES } from '../../engine/types';

export const OWN_CSV_COLUMNS = ['date', 'series', 'game', 'team', 'player', 'champion'] as const;

export interface OwnCsvResult {
  series: Series[];
  /** Plain-language problems; rows or series named here were left out. */
  problems: string[];
}

/**
 * Read a team's own games from a CSV with the columns date, series, game, team, player,
 * champion (one row per pick). A row with an empty player is a ban by that team.
 * Every series is treated as hard Fearless.
 */
export function seriesFromOwnCsv(text: string): OwnCsvResult {
  const problems: string[] = [];
  const rows = parseCsv(text).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.trim().toLowerCase(), v.trim()])));
  const first = rows[0];
  if (!first) return { series: [], problems: ['The file has no rows.'] };
  const missing = OWN_CSV_COLUMNS.filter((c) => !(c in first));
  if (missing.length) return { series: [], problems: [`Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Expected: ${OWN_CSV_COLUMNS.join(', ')}.`] };

  const grouped = new Map<string, { date: string; games: Map<number, Game>; teams: string[] }>();
  rows.forEach((r, i) => {
    const line = i + 2;
    const game = Number(r['game']);
    if (!r['series'] || !r['team'] || !r['champion'] || !Number.isInteger(game) || game < 1) {
      problems.push(`Line ${line}: needs a series, a whole game number, a team and a champion. Skipped.`);
      return;
    }
    if (Number.isNaN(Date.parse(r['date'] ?? ''))) {
      problems.push(`Line ${line}: "${r['date']}" is not a date (use YYYY-MM-DD). Skipped.`);
      return;
    }
    let s = grouped.get(r['series']);
    if (!s) grouped.set(r['series'], (s = { date: r['date'] as string, games: new Map(), teams: [] }));
    if ((r['date'] as string) < s.date) s.date = r['date'] as string;
    if (!s.teams.includes(r['team'])) s.teams.push(r['team']);
    let g = s.games.get(game);
    if (!g) s.games.set(game, (g = { number: game, sides: { blue: '', red: '' }, picks: [], bans: [] }));
    if (r['player']) {
      const slot = g.picks.filter((p) => p.team === r['team']).length;
      g.picks.push({ team: r['team'], player: r['player'], role: ROLES[slot] ?? 'top', champion: r['champion'] });
    } else g.bans.push({ team: r['team'], champion: r['champion'] });
  });

  const series: Series[] = [];
  for (const [id, s] of grouped) {
    if (s.teams.length !== 2) {
      problems.push(`Series "${id}" has ${s.teams.length} team name${s.teams.length === 1 ? '' : 's'}; a series needs exactly two. Left out.`);
      continue;
    }
    const [a, b] = s.teams as [string, string];
    const games = [...s.games.values()].sort((x, y) => x.number - y.number).map((g) => ({ ...g, sides: { blue: a, red: b } }));
    series.push({ id, date: s.date, teams: [a, b], bestOf: 5, mode: 'hard', games });
  }
  series.sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));
  return { series, problems };
}
