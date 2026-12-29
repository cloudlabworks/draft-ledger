import { describe, expect, it } from 'vitest';
import { parseCsv, seriesFromGridTables } from '../src/adapters/grid/parse';

describe('parseCsv', () => {
  it('handles quotes, doubled quotes and CRLF', () => {
    expect(parseCsv('a,b\r\n"x, y","he said ""hi"""\r\n1,2\n')).toEqual([{ a: 'x, y', b: 'he said "hi"' }, { a: '1', b: '2' }]);
  });
});

describe('seriesFromGridTables', () => {
  const games = 'title,series_id,game_id,game_number,started_at\nlol,s1,g1,1,2026-01-02T10:00:00.000Z\nlol,s1,g2,2,2026-01-02T11:00:00.000Z\nval,v1,g9,1,2026-01-01T10:00:00.000Z\nlol,s2,g3,1,2026-01-03T10:00:00.000Z\n';
  const row = (sid: string, n: number, team: string, side: string, i: number, status = 'active') =>
    `lol,${sid},g,${n},${team},${team},${side},${team}-p${i},P${i},c,${team}-champ-${n}-${i},${status},1`;
  const full = (sid: string, n: number) => [0, 1, 2, 3, 4].flatMap((i) => [row(sid, n, 'T1', 'blue', i), row(sid, n, 'T2', 'red', i)]);
  const header = 'title,series_id,game_id,game_number,team_id,team_name,side,player_id,player_name,character_id,character_name,participation_status,session';
  // s1 is complete; s2 is one pick short. An inactive row and a duplicate are ignored. Made-up rows only.
  const rosters = [header, ...full('s1', 1), ...full('s1', 2), row('s1', 1, 'T1', 'blue', 9, 'inactive'), row('s1', 1, 'T1', 'blue', 0), ...full('s2', 1).slice(1)].join('\n');

  it('keeps complete series, drops incomplete ones, and reports both', () => {
    const { series, report } = seriesFromGridTables(games, rosters);
    expect(report).toEqual({ seriesInTables: 2, seriesKept: 1, seriesDroppedIncomplete: 1, seriesDroppedNoDate: 0, gamesKept: 2 });
    expect(series[0]?.games.map((g) => g.picks.length)).toEqual([10, 10]);
    expect(series[0]?.games[0]?.sides).toEqual({ blue: 'T1', red: 'T2' });
    expect(series[0]?.date).toBe('2026-01-02T10:00:00.000Z');
  });
});
