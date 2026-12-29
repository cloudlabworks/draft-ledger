import type { BoardData } from '../../ui/sample';
import { seriesFromGridTables } from './parse';

/** The hackathon sponsor's own public repository. The tables are read from there, never copied here. */
const BASE = 'https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main/meta/';

export const SPONSOR_LABEL = 'Load hackathon series';

export const SPONSOR_NOTICE =
  "Reads the hackathon sponsor's match tables from their public repository into this browser tab only. The data is licensed for hackathon use: it is not stored, sent anywhere or redistributed by this page.";

async function text(name: string): Promise<string> {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.text();
}

/** Load the sponsor tables in memory and put the most recent series of three or more games on the board. */
export async function loadSponsorBoardData(names: readonly string[] = []): Promise<BoardData> {
  const [games, rosters] = await Promise.all([text('games.csv'), text('rosters.csv')]);
  const { series, report, labels } = seriesFromGridTables(games, rosters);
  const ordered = [...series].sort((a, b) => a.date.localeCompare(b.date));
  const shown = [...ordered].reverse().find((s) => s.games.length >= 3);
  if (!shown) throw new Error('no series with three or more games in the tables');
  return {
    kind: 'sponsor',
    champions: names.length ? names : [...new Set(series.flatMap((s) => s.games.flatMap((g) => g.picks.map((p) => p.champion))))].sort(),
    series: shown,
    history: ordered.filter((s) => s.date < shown.date),
    labels,
    sourceLabel: `Hackathon sponsor data, loaded into this tab only: ${report.seriesKept} series (${report.seriesDroppedIncomplete} left out as incomplete). Picks only; the tables carry no bans or roles.`,
  };
}
