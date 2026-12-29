import type { Game, Pick, Role, Series, TeamId } from './types';
import { ROLES } from './types';

/**
 * Seeded generator of made-up series for tests and the bundled sample.
 * Teams, players and champions are invented names; nothing here is real match data.
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SyntheticOptions {
  seed: number;
  teams: number;
  series: number;
  /** Champions that exist per role. */
  championsPerRole: number;
  /** Champions each player is comfortable on. */
  poolSize: number;
}

interface SynPlayer {
  id: string;
  role: Role;
  /** Champions in preference order; earlier means picked more often. */
  pool: string[];
}

function weightedIndex(rand: () => number, n: number): number {
  // Weight 1/(i+1): the first champion in a pool is picked most.
  let total = 0;
  for (let i = 0; i < n; i++) total += 1 / (i + 1);
  let x = rand() * total;
  for (let i = 0; i < n; i++) {
    x -= 1 / (i + 1);
    if (x <= 0) return i;
  }
  return n - 1;
}

export function generateSeries(options: SyntheticOptions): Series[] {
  const rand = mulberry32(options.seed);
  const roster = new Map<TeamId, SynPlayer[]>();
  const teamIds: TeamId[] = [];
  for (let t = 0; t < options.teams; t++) {
    const team = `Team ${String.fromCharCode(65 + t)}`;
    teamIds.push(team);
    roster.set(
      team,
      ROLES.map((role) => {
        const all = Array.from({ length: options.championsPerRole }, (_, i) => `${role}-${String(i + 1).padStart(2, '0')}`);
        for (let i = all.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [all[i], all[j]] = [all[j] as string, all[i] as string];
        }
        return { id: `${team} ${role}`, role, pool: all.slice(0, options.poolSize) };
      }),
    );
  }

  const out: Series[] = [];
  for (let s = 0; s < options.series; s++) {
    const a = teamIds[Math.floor(rand() * teamIds.length)] as TeamId;
    let b = a;
    while (b === a) b = teamIds[Math.floor(rand() * teamIds.length)] as TeamId;
    const gamesPlayed = 3 + Math.floor(rand() * 3);
    const used = new Set<string>();
    const games: Game[] = [];
    for (let g = 1; g <= gamesPlayed; g++) {
      const picks: Pick[] = [];
      const inGame = new Set<string>();
      for (const team of [a, b]) {
        for (const player of roster.get(team) ?? []) {
          const open = player.pool.filter((c) => !used.has(c) && !inGame.has(c));
          let champion: string;
          if (open.length > 0) {
            champion = open[weightedIndex(rand, open.length)] as string;
          } else {
            // Pool exhausted by the series: forced onto a champion outside it.
            let i = 1;
            do champion = `${player.role}-${String(i++).padStart(2, '0')}`;
            while (used.has(champion) || inGame.has(champion));
          }
          inGame.add(champion);
          picks.push({ team, player: player.id, role: player.role, champion });
        }
      }
      for (const c of inGame) used.add(c);
      games.push({ number: g, sides: g % 2 === 1 ? { blue: a, red: b } : { blue: b, red: a }, picks, bans: [] });
    }
    const day = new Date(Date.UTC(2026, 0, 1 + s)).toISOString().slice(0, 10);
    out.push({ id: `syn-${String(s + 1).padStart(4, '0')}`, date: day, teams: [a, b], bestOf: 5, mode: 'hard', games });
  }
  return out;
}
