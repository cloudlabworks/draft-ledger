/**
 * Data model for a Fearless Draft series.
 *
 * Champions and players are plain strings: the engine never needs to know what
 * a champion is, only whether two names are the same.
 */

export type Side = 'blue' | 'red';
export type Role = 'top' | 'jungle' | 'mid' | 'bot' | 'support';
export const ROLES: readonly Role[] = ['top', 'jungle', 'mid', 'bot', 'support'];

/**
 * - `hard`: a champion picked by either team is gone for both teams for the rest of the series.
 * - `soft`: a team cannot repeat its own picks; the opponent still can.
 * - `none`: standard draft, nothing carries over.
 */
export type FearlessMode = 'hard' | 'soft' | 'none';

export type TeamId = string;
export type PlayerId = string;
export type Champion = string;

export interface Pick {
  team: TeamId;
  player: PlayerId;
  role: Role;
  champion: Champion;
}

export interface Ban {
  team: TeamId;
  champion: Champion;
}

export interface Game {
  /** 1-based position in the series. */
  number: number;
  /** Which team drafted on which side this game. */
  sides: Record<Side, TeamId>;
  picks: Pick[];
  bans: Ban[];
}

export interface Series {
  id: string;
  /** ISO date, used only to order history. */
  date: string;
  teams: [TeamId, TeamId];
  bestOf: 1 | 3 | 5;
  mode: FearlessMode;
  games: Game[];
}
