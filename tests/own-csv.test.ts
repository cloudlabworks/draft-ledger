import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ownBoardData } from '../src/adapters/own/load';
import { seriesFromOwnCsv } from '../src/adapters/own/parse';
import { buildLedger } from '../src/engine/ledger';

describe('own CSV import', () => {
  it('reads the bundled sample: valid Fearless series, names taken from the file', () => {
    const { series, problems } = seriesFromOwnCsv(readFileSync('samples/own-games-sample.csv', 'utf8'));
    expect(problems).toEqual([]);
    expect(series.map((s) => s.games.length)).toEqual([3, 4, 3, 4]);
    expect(series.flatMap((s) => buildLedger(s).violations)).toEqual([]);
    const board = ownBoardData(readFileSync('samples/own-games-sample.csv', 'utf8'));
    expect(board.history.length).toBe(3);
    expect(board.champions.length).toBe(50);
    expect(ownBoardData('date,series,game,team,player,champion\n2026-01-01,s,1,A,a,x\n2026-01-01,s,1,B,b,y\n', ['x', 'y', 'z']).champions).toEqual(['x', 'y', 'z']);
  });

  it('reads bans, tolerates header case, and explains what it skipped', () => {
    const csv = 'Date,Series,Game,Team,Player,Champion\n2026-01-01,s,1,A,a1,alpha\n2026-01-01,s,1,B,b1,bravo\n2026-01-01,s,1,A,,delta\nnot-a-date,s,1,A,a2,echo\n2026-01-01,s,x,A,a2,echo\n2026-01-02,t,1,A,a1,alpha\n';
    const { series, problems } = seriesFromOwnCsv(csv);
    expect(series.length).toBe(1);
    expect(series[0]?.games[0]?.bans).toEqual([{ team: 'A', champion: 'delta' }]);
    expect(problems.length).toBe(3);
    expect(problems.join(' ')).toMatch(/Line 5.*not a date/);
    expect(problems.join(' ')).toMatch(/Series "t" has 1 team name/);
  });

  it('names missing columns', () => {
    expect(seriesFromOwnCsv('date,team\n2026-01-01,A\n').problems[0]).toMatch(/Missing columns: series, game, player, champion/);
    expect(() => ownBoardData('')).toThrow();
  });
});
