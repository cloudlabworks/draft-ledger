import type { Game, Series, TeamId } from '../engine/types';
import { ROLES } from '../engine/types';

export interface BlankForm {
  teamA: string;
  teamB: string;
  /** Comma-separated player names, five per team. */
  playersA: string;
  playersB: string;
}

export const DEFAULT_BLANK: BlankForm = { teamA: 'Our team', teamB: 'Opponent', playersA: 'Top, Jungle, Mid, Bot, Support', playersB: 'Top, Jungle, Mid, Bot, Support' };

const names = (text: string): string[] => text.split(',').map((x) => x.trim()).filter(Boolean);

/** Check a blank-series form. Returns a plain-language problem, or null when it is usable. */
export function blankProblem(form: BlankForm): string | null {
  const a = form.teamA.trim();
  const b = form.teamB.trim();
  if (!a || !b) return 'Both teams need a name.';
  if (a.toLowerCase() === b.toLowerCase()) return 'The two teams need different names.';
  for (const [team, text] of [[a, form.playersA], [b, form.playersB]] as const) {
    const list = names(text);
    if (list.length !== 5) return `${team} needs exactly five players, separated by commas (found ${list.length}).`;
    if (new Set(list.map((n) => n.toLowerCase())).size !== 5) return `${team} has the same player twice.`;
  }
  return null;
}

function emptyGame(number: number, a: TeamId, b: TeamId, players: Record<TeamId, string[]>): Game {
  const picks = [a, b].flatMap((team) => (players[team] ?? []).map((player, i) => ({ team, player, role: ROLES[i] ?? 'top', champion: '' })));
  return { number, sides: number % 2 === 1 ? { blue: a, red: b } : { blue: b, red: a }, picks, bans: [] };
}

/** A new hard Fearless series with one empty game. Player ids are prefixed with the team so two teams can share names. */
export function blankSeries(form: BlankForm, date: string): Series {
  const a = form.teamA.trim();
  const b = form.teamB.trim();
  const players = { [a]: names(form.playersA).map((n) => `${a} ${n}`), [b]: names(form.playersB).map((n) => `${b} ${n}`) };
  return { id: `manual-${date}`, date, teams: [a, b], bestOf: 5, mode: 'hard', games: [emptyGame(1, a, b, players)] };
}

/** The series with one more empty game for the players of its last game, or unchanged at five games. */
export function withNextGame(series: Series): Series {
  const last = series.games[series.games.length - 1];
  if (!last || series.games.length >= series.bestOf) return series;
  const [a, b] = series.teams;
  const players = { [a]: last.picks.filter((p) => p.team === a).map((p) => p.player), [b]: last.picks.filter((p) => p.team === b).map((p) => p.player) };
  return { ...series, games: [...series.games, emptyGame(last.number + 1, a, b, players)] };
}
