import type { Champion, FearlessMode, Game, Series, TeamId } from './types';

export type ViolationKind =
  | 'locked-pick'
  | 'banned-pick'
  | 'duplicate-pick'
  | 'duplicate-ban'
  | 'unknown-team'
  | 'game-order';

export interface Violation {
  game: number;
  kind: ViolationKind;
  team?: TeamId;
  champion?: Champion;
  message: string;
}

export interface GameLedger {
  game: number;
  /** Champions each team may not pick in this game because of earlier games. */
  lockedFor: Record<TeamId, ReadonlySet<Champion>>;
  /** Champions this game adds to the series lockout. */
  burned: Champion[];
}

export interface SeriesLedger {
  games: GameLedger[];
  /** Lockout that would apply to the next game not yet played. */
  lockedForNext: Record<TeamId, ReadonlySet<Champion>>;
  violations: Violation[];
}

const championKey = (c: Champion): string => c.trim().toLowerCase();

function emptyLocks(teams: readonly TeamId[]): Record<TeamId, Set<Champion>> {
  const out: Record<TeamId, Set<Champion>> = {};
  for (const t of teams) out[t] = new Set();
  return out;
}

function snapshot(locks: Record<TeamId, Set<Champion>>): Record<TeamId, ReadonlySet<Champion>> {
  const out: Record<TeamId, ReadonlySet<Champion>> = {};
  for (const [t, s] of Object.entries(locks)) out[t] = new Set(s);
  return out;
}

function burn(
  locks: Record<TeamId, Set<Champion>>,
  mode: FearlessMode,
  teams: readonly TeamId[],
  game: Game,
): void {
  if (mode === 'none') return;
  for (const p of game.picks) {
    const key = championKey(p.champion);
    if (key === '') continue; // not entered yet
    if (mode === 'hard') for (const t of teams) locks[t]?.add(key);
    else locks[p.team]?.add(key);
  }
}

function checkGame(
  game: Game,
  teams: readonly TeamId[],
  locks: Record<TeamId, Set<Champion>>,
  violations: Violation[],
): void {
  const banned = new Set<string>();
  for (const b of game.bans) {
    const key = championKey(b.champion);
    if (banned.has(key)) {
      violations.push({ game: game.number, kind: 'duplicate-ban', team: b.team, champion: b.champion, message: `${b.champion} is banned twice in game ${game.number}` });
    }
    banned.add(key);
  }
  const picked = new Set<string>();
  for (const p of game.picks) {
    const key = championKey(p.champion);
    if (key === '') continue; // not entered yet
    if (!teams.includes(p.team)) {
      violations.push({ game: game.number, kind: 'unknown-team', team: p.team, champion: p.champion, message: `${p.team} is not one of the two teams in this series` });
      continue;
    }
    if (picked.has(key)) {
      violations.push({ game: game.number, kind: 'duplicate-pick', team: p.team, champion: p.champion, message: `${p.champion} is picked twice in game ${game.number}` });
    }
    picked.add(key);
    if (banned.has(key)) {
      violations.push({ game: game.number, kind: 'banned-pick', team: p.team, champion: p.champion, message: `${p.champion} is banned in game ${game.number}` });
    }
    if (locks[p.team]?.has(key)) {
      violations.push({ game: game.number, kind: 'locked-pick', team: p.team, champion: p.champion, message: `${p.champion} was already used in this series and is locked for ${p.team}` });
    }
  }
}

/**
 * Walk a series in game order and work out, for every game, what was locked
 * going in and what it burned. Pure: editing an earlier game and calling this
 * again recalculates every later game.
 */
export function buildLedger(series: Series): SeriesLedger {
  const teams = series.teams;
  const locks = emptyLocks(teams);
  const violations: Violation[] = [];
  const games: GameLedger[] = [];
  const ordered = [...series.games].sort((a, b) => a.number - b.number);

  ordered.forEach((game, i) => {
    if (game.number !== i + 1) {
      violations.push({ game: game.number, kind: 'game-order', message: `expected game ${i + 1}, found game ${game.number}` });
    }
    checkGame(game, teams, locks, violations);
    games.push({
      game: game.number,
      lockedFor: snapshot(locks),
      burned: series.mode === 'none' ? [] : [...new Set(game.picks.map((p) => championKey(p.champion)).filter((c) => c !== ''))],
    });
    burn(locks, series.mode, teams, game);
  });

  return { games, lockedForNext: snapshot(locks), violations };
}

/** True when `team` may still pick `champion` in the next unplayed game. */
export function isAvailable(ledger: SeriesLedger, team: TeamId, champion: Champion): boolean {
  return !ledger.lockedForNext[team]?.has(championKey(champion));
}

export const normalizeChampion = championKey;
