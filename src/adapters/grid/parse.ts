import { parseCsv } from '../../engine/csv';
import type { Game, Pick, Series } from '../../engine/types';
import { ROLES } from '../../engine/types';

/**
 * Reads the hackathon sponsor's `meta/games.csv` and `meta/rosters.csv` tables into
 * Series objects, in memory. The tables are licensed for hackathon use only: this
 * module never writes them anywhere, and nothing it returns may be committed or bundled.
 *
 * The tables carry picks only (no bans) and no role column. Roles are assigned by row
 * order within a team, which is unverified; nothing in the engine's scoring uses them.
 */

export { parseCsv };

export interface GridLoadReport {
  seriesInTables: number;
  seriesKept: number;
  /** Series left out because a game did not have exactly five usable picks per team. */
  seriesDroppedIncomplete: number;
  seriesDroppedNoDate: number;
  gamesKept: number;
}

export function seriesFromGridTables(gamesCsv: string, rostersCsv: string, title = 'lol'): { series: Series[]; report: GridLoadReport; labels: Record<string, string> } {
  const games = parseCsv(gamesCsv).filter((g) => g['title'] === title);
  const rosters = parseCsv(rostersCsv).filter((r) => r['title'] === title);

  const dateOf = new Map<string, string>();
  for (const g of games) {
    const sid = g['series_id'] ?? '';
    const at = g['started_at'] ?? '';
    if (at && (!dateOf.has(sid) || at < (dateOf.get(sid) as string))) dateOf.set(sid, at);
  }

  /** Display names for team and player ids. In memory only. */
  const labels: Record<string, string> = {};
  const bySeries = new Map<string, Map<number, Record<string, string>[]>>();
  for (const r of rosters) {
    if (r['team_id'] && r['team_name']) labels[r['team_id']] = r['team_name'];
    if (r['player_id'] && r['player_name']) labels[r['player_id']] = r['player_name'];
    if (r['participation_status'] !== 'active' || !(r['character_name'] ?? '').trim()) continue;
    const sid = r['series_id'] ?? '';
    const n = Number(r['game_number']);
    let gs = bySeries.get(sid);
    if (!gs) bySeries.set(sid, (gs = new Map()));
    let rows = gs.get(n);
    if (!rows) gs.set(n, (rows = []));
    if (!rows.some((x) => x['player_id'] === r['player_id'])) rows.push(r);
  }

  const report: GridLoadReport = { seriesInTables: bySeries.size, seriesKept: 0, seriesDroppedIncomplete: 0, seriesDroppedNoDate: 0, gamesKept: 0 };
  const out: Series[] = [];
  for (const [sid, gs] of bySeries) {
    const date = dateOf.get(sid);
    if (!date) { report.seriesDroppedNoDate += 1; continue; }
    const numbers = [...gs.keys()].sort((a, b) => a - b);
    const built: Game[] = [];
    let ok = numbers.every((n, i) => n === i + 1);
    let teams: string[] = [];
    for (const n of numbers) {
      const rows = gs.get(n) ?? [];
      const byTeam = new Map<string, Record<string, string>[]>();
      for (const r of rows) {
        const t = r['team_id'] ?? '';
        byTeam.set(t, [...(byTeam.get(t) ?? []), r]);
      }
      if (byTeam.size !== 2 || [...byTeam.values()].some((v) => v.length !== 5)) { ok = false; break; }
      if (teams.length === 0) teams = [...byTeam.keys()];
      if (!teams.every((t) => byTeam.has(t))) { ok = false; break; }
      const picks: Pick[] = [];
      const sides: Partial<Record<'blue' | 'red', string>> = {};
      for (const [team, v] of byTeam) {
        const side = (v[0]?.['side'] ?? '').toLowerCase();
        if (side === 'blue' || side === 'red') sides[side] = team;
        v.forEach((r, i) => picks.push({ team, player: r['player_id'] ?? '', role: ROLES[i] ?? 'top', champion: r['character_name'] ?? '' }));
      }
      built.push({ number: n, sides: { blue: sides.blue ?? (teams[0] as string), red: sides.red ?? (teams[1] as string) }, picks, bans: [] });
    }
    if (!ok || teams.length !== 2) { report.seriesDroppedIncomplete += 1; continue; }
    report.seriesKept += 1;
    report.gamesKept += built.length;
    out.push({ id: sid, date, teams: [teams[0] as string, teams[1] as string], bestOf: 5, mode: 'hard', games: built });
  }
  return { series: out, report, labels };
}
