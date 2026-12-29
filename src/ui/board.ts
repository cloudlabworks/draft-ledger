import type { Evaluation } from '../engine/evaluate';
import { evaluate } from '../engine/evaluate';
import { buildLedger, normalizeChampion } from '../engine/ledger';
import { PlayerHistory } from '../engine/pool';
import type { Ranker } from '../engine/rankers';
import { peerRecentRanker } from '../engine/rankers';
import { shiftByGame } from '../engine/shift';
import type { Game, PlayerId, Series, TeamId } from '../engine/types';
import type { BlankForm } from './blank';
import { blankProblem, blankSeries, DEFAULT_BLANK, withNextGame } from './blank';
import { modeLabel, withMode } from './mode';
import type { BoardData } from './sample';

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** Riot's own wording (Legal Jibber Jabber, rule 6), shown wherever Riot content is present. */
export const RIOT_FAN_NOTICE =
  'Draft Ledger was created under Riot Games\' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.';

export const RIOT_NOTICE =
  "Draft Ledger isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.";

export interface BoardHooks {
  /** Offered as a button while the sample is showing. */
  loadSponsor?: { label: string; notice: string; load: () => Promise<BoardData> };
  /** True when this build bundles Riot content (the champion name list). */
  riotContent?: boolean;
  /** Champion names bundled with this build; empty when there are none. */
  names?: readonly string[];
  /** Turns the text of a file the user chose into board data. */
  loadOwn?: (text: string) => BoardData;
}

/** Players of a team in order of first appearance in the series. */
function playersOf(series: Series, team: TeamId): PlayerId[] {
  const out: PlayerId[] = [];
  for (const g of series.games) for (const p of g.picks) if (p.team === team && !out.includes(p.player)) out.push(p.player);
  return out;
}

export function renderBoard(root: HTMLElement, initial: BoardData, hooks: BoardHooks = {}): void {
  let data = initial;
  let series = data.series;
  let history = new PlayerHistory();
  let evaluation: Evaluation | undefined;
  let status = '';
  let ownStatus = '';
  let blank: BlankForm = { ...DEFAULT_BLANK };
  let blankStatus = '';
  let suggest: Ranker | undefined;
  /** Bans already made in the game about to be drafted. */
  let nextBans: string[] = [];

  const label = (id: string): string => data.labels?.[id] ?? id;

  const setData = (d: BoardData): void => {
    data = d;
    series = d.series;
    history = new PlayerHistory();
    for (const s of d.history) history.add(s);
    evaluation = evaluate(d.history);
    suggest = peerRecentRanker(evaluation.windowDays);
    for (const s of [...d.history].sort((x, y) => x.date.localeCompare(y.date))) suggest.observe(s);
    nextBans = [];
    known = new Set(d.champions.map(normalizeChampion));
  };

  let known = new Set<string>();

  const teamTable = (team: TeamId, bad: Set<string>): string => {
    const head = series.games.map((g) => `<th>Game ${g.number}</th>`).join('');
    const rows = playersOf(series, team)
      .map((player) => {
        const cells = series.games
          .map((g) => {
            const pick = g.picks.find((p) => p.team === team && p.player === player);
            if (!pick) return '<td>did not play</td>';
            const key = `${g.number}|${team}|${player}`;
            const cls = bad.has(key) ? 'pick bad' : known.size > 0 && pick.champion && !known.has(normalizeChampion(pick.champion)) ? 'pick unknown' : 'pick';
            return `<td><input list="champions" class="${cls}" data-key="${esc(key)}" value="${esc(pick.champion)}" aria-label="${esc(`${label(player)}, game ${g.number}`)}" /></td>`;
          })
          .join('');
        return `<tr><th scope="row">${esc(label(player))}</th>${cells}</tr>`;
      })
      .join('');
    const bans = series.games
      .map((g) => {
        const value = g.bans.filter((x) => x.team === team).map((x) => x.champion).join(', ');
        return `<td><input class="pick" data-bans="${esc(`${g.number}|${team}`)}" value="${esc(value)}" placeholder="a, b, c" aria-label="${esc(`${label(team)} bans, game ${g.number}`)}" /></td>`;
      })
      .join('');
    return `<h3>${esc(label(team))}</h3><table><thead><tr><th>Player</th>${head}</tr></thead><tbody>${rows}<tr><th scope="row">Bans</th>${bans}</tr></tbody></table>`;
  };

  const squeeze = (team: TeamId, locked: ReadonlySet<string>): string => {
    const last = series.games[series.games.length - 1];
    const rows = (last?.picks ?? [])
      .filter((p) => p.team === team)
      .map((p) => {
        const pool = history.pool(p.player);
        const open = pool.filter((e) => !locked.has(e.champion));
        // A player with no recorded games has nothing to run out of: say so in neutral text, not as a red count.
        const cls = pool.length === 0 ? 'left none' : open.length === 0 ? 'left out' : open.length <= 2 ? 'left low' : 'left';
        const count = pool.length === 0 ? 'no recorded games' : `${open.length} of ${pool.length} left`;
        const chips = pool
          .map((e) => `<span class="chip${locked.has(e.champion) ? ' gone' : ''}" title="last played ${esc(e.lastPlayed.slice(0, 10))}">${esc(e.champion)} &times;${e.games}</span>`)
          .join('');
        const likely = suggest?.rank({ player: p.player, locked, at: Date.parse(series.date) }, 3) ?? [];
        return `<tr><th scope="row">${esc(label(p.player))}</th><td class="${cls}">${count}</td><td class="likely">${likely.length ? esc(likely.join(', ')) : 'no recent games'}</td><td><div class="chips">${chips || 'no recorded games'}</div></td></tr>`;
      })
      .join('');
    return `<h3>${esc(label(team))}</h3><table><thead><tr><th>Player</th><th>Pool</th><th>Short list of 3</th><th>Most played (struck through: unavailable)</th></tr></thead><tbody>${rows}</tbody></table>`;
  };

  const shift = (team: TeamId): string => {
    const last = series.games[series.games.length - 1];
    const rows = (last?.picks ?? [])
      .filter((p) => p.team === team)
      .map((p) => {
        const cells = shiftByGame(data.history, p.player)
          .map((c) => `<td>${c.n === 0 ? 'no games' : `${Math.round((c.comfort / c.n) * 100)}% <span class="n">of ${c.n}</span>`}</td>`)
          .join('');
        return `<tr><th scope="row">${esc(label(p.player))}</th>${cells}</tr>`;
      })
      .join('');
    return `<h3>${esc(label(team))}</h3><table><thead><tr><th>Player</th><th>Game 1</th><th>Game 2</th><th>Game 3</th><th>Game 4</th><th>Game 5</th></tr></thead><tbody>${rows}</tbody></table>`;
  };

  const scorePanel = (): string => {
    if (!evaluation || evaluation.scores.every((s) => s.earlier.n + s.heldOut.n === 0)) return '';
    const pct = (h: number | undefined, n: number): string => (n === 0 ? 'no sample' : `${(((h ?? 0) / n) * 100).toFixed(1)}%`);
    const first = evaluation.scores[0];
    const rows = evaluation.scores
      .map((s) => `<tr><th scope="row">${esc(s.name)}</th><td>${pct(s.earlier.hits[3], s.earlier.n)}</td><td>${pct(s.heldOut.hits[1], s.heldOut.n)}</td><td>${pct(s.heldOut.hits[3], s.heldOut.n)}</td><td>${pct(s.heldOut.hits[5], s.heldOut.n)}</td></tr>`)
      .join('');
    const bestAtThree = Math.max(...evaluation.scores.map((s) => (s.heldOut.n === 0 ? 0 : (s.heldOut.hits[3] ?? 0) / s.heldOut.n)));
    const caveat =
      (data.kind === 'sample'
        ? 'These numbers come from the synthetic sample, whose made-up players avoid used champions by design. They show the scoring works, nothing about real teams. '
        : '') +
      'Limits: this is one date split of one dataset, with no confidence intervals. ' +
      (bestAtThree < 0.5 ? 'Even the best list is right less than half the time at three names. ' : '') +
      'Read a short list as a place to start looking, not a prediction.';
    return `
      <section class="panel" id="scores">
        <h2>How often is a short list right?</h2>
        <table><thead><tr><th>Short list built from</th><th>List of 3, earlier series</th><th>List of 1, held out</th><th>List of 3, held out</th><th>List of 5, held out</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="note">Each pick from game 2 onward by a player with 10 or more earlier games is replayed using only series that came before it. Earlier series: ${first?.earlier.n ?? 0} picks. Held out (the most recent 30% of series, from ${esc((evaluation.heldOutFrom ?? '').slice(0, 10))}): ${first?.heldOut.n ?? 0} picks. The peer window (${evaluation.windowDays} days, from ${evaluation.windowsTried.join(', ')}) was chosen on the earlier series only. ${caveat}</p>
      </section>`;
  };

  const draw = (): void => {
    const ledger = buildLedger(series);
    const bad = new Set<string>();
    for (const v of ledger.violations) {
      const g = series.games.find((x) => x.number === v.game);
      for (const p of g?.picks ?? []) {
        if (v.champion && normalizeChampion(p.champion) === normalizeChampion(v.champion) && (!v.team || p.team === v.team)) bad.add(`${v.game}|${p.team}|${p.player}`);
      }
    }
    const [a, b] = series.teams;
    const withBans = (team: TeamId): ReadonlySet<string> => new Set([...(ledger.lockedForNext[team] ?? []), ...nextBans.map(normalizeChampion)]);
    const nextGame = series.games.length + 1;
    const typed = [...series.games.flatMap((g) => [...g.picks.map((p) => [g.number, p.champion] as const), ...g.bans.map((x) => [g.number, x.champion] as const)]), ...nextBans.map((c) => [nextGame, c] as const)];
    const unknown = known.size === 0 ? [] : typed.filter(([, c]) => c && !known.has(normalizeChampion(c)));
    const typos = unknown.length ? `<ul class="viol warn">${unknown.map(([n, c]) => `<li>${esc(c)} (game ${n}) is not a name this board knows. Check the spelling.</li>`).join('')}</ul>` : '';
    const violations = ledger.violations.length ? `<ul class="viol">${ledger.violations.map((v) => `<li>${esc(v.message.replace(v.team ?? '\u0000', label(v.team ?? '')))}</li>`).join('')}</ul>` : '';
    const loader =
      hooks.loadSponsor && data.kind === 'sample'
        ? `<div class="banner"><button id="load-sponsor" type="button">${esc(hooks.loadSponsor.label)}</button> ${esc(hooks.loadSponsor.notice)} <span id="load-status">${esc(status)}</span></div>`
        : '';
    const own = hooks.loadOwn
      ? `<div class="banner"><label>Load your own games (CSV: date, series, game, team, player, champion): <input type="file" id="own-csv" accept=".csv,text/csv" /></label> The file is read in this tab only. <span id="own-status">${esc(ownStatus)}</span></div>`
      : '';
    const field = (id: keyof BlankForm, text: string, wide = false): string =>
      `<label>${text} <input class="pick${wide ? ' wide' : ''}" id="blank-${id}" value="${esc(blank[id])}" /></label>`;
    const blankForm = `
      <details class="banner" id="blank"${blankStatus ? ' open' : ''}>
        <summary>Start a blank series</summary>
        <div class="form">${field('teamA', 'Team')}${field('playersA', 'Five players', true)}</div>
        <div class="form">${field('teamB', 'Team')}${field('playersB', 'Five players', true)}</div>
        <p><button id="blank-start" type="button">Start</button> <span id="blank-status" class="problem">${esc(blankStatus)}</span></p>
      </details>`;
    const addGame = series.games.length < series.bestOf ? `<p><button id="add-game" type="button">Add game ${series.games.length + 1}</button></p>` : '';
    const modes = [
      ['hard', 'Hard: a champion picked by either team is gone for both'],
      ['soft', 'Soft: a team cannot repeat its own picks'],
      ['none', 'None: standard draft'],
    ].map(([value, text]) => `<option value="${value}"${series.mode === value ? ' selected' : ''}>${text}</option>`).join('');
    root.innerHTML = `
      <h1>Draft Ledger</h1>
      <p class="sub">The Fearless series board: what has been used, and what each player has left.</p>
      <div class="banner" id="source">${esc(data.sourceLabel)}</div>
      ${loader}
      ${own}
      ${blankForm}
      <section class="panel">
        <div class="ledger-heading">
          <h2>Series ledger: ${esc(label(a))} vs ${esc(label(b))}, best of ${series.bestOf}, ${modeLabel(series.mode)}</h2>
          <label for="mode">Mode: <select id="mode">${modes}</select></label>
        </div>
        <div class="cols ledger-cols"><div>${teamTable(a, bad)}</div><div>${teamTable(b, bad)}</div></div>
        ${violations}
        ${typos}
        ${addGame}
        <p class="note">Edit any pick. Every later game and the pools below recalculate.</p>
      </section>
      <section class="panel">
        <h2>Pool squeeze going into game ${series.games.length + 1}</h2>
        <div class="cols">
          <div>${squeeze(a, withBans(a))}</div>
          <div>${squeeze(b, withBans(b))}</div>
        </div>
        <p><label>Bans already made in game ${nextGame}: <input class="pick wide" id="next-bans" value="${esc(nextBans.join(', '))}" placeholder="a, b, c" /></label></p>
        <p class="note">The short list is what this player and players with similar pools have picked recently, with everything unavailable removed; several names, because the choice stays with the coach. Each chip is a champion the player has actually played in earlier recorded series, with the number of games. Struck through means the series has burned it. Counts are small samples; read them as what has been shown, not what is possible.</p>
      </section>
      <section class="panel" id="shift">
        <h2>Fearless shift: how often each player is on a favourite, by game</h2>
        <div class="cols"><div>${shift(a)}</div><div>${shift(b)}</div></div>
        <p class="note">Share of the player's recorded picks in that game number that were one of their three most played champions, with the number of picks it is based on. A falling share shows where a series pushes the player off comfort. Small counts mean little.</p>
      </section>
      ${scorePanel()}
      <datalist id="champions">${data.champions.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      <footer>${hooks.riotContent || data.kind === 'sponsor' ? `<p id="fan-notice">${esc(RIOT_FAN_NOTICE)}</p>` : ''}<p>${esc(RIOT_NOTICE)}</p></footer>`;
  };

  root.addEventListener('change', (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el.id === 'own-csv') {
      const file = el.files?.[0];
      if (!file || !hooks.loadOwn) return;
      const load = hooks.loadOwn;
      file.text().then((t) => {
        try { setData(load(t)); ownStatus = ''; } catch (e) { ownStatus = `Could not read that file: ${e instanceof Error ? e.message : String(e)}`; }
        draw();
      });
      return;
    }
    const list = (): string[] => el.value.split(',').map((x) => x.trim()).filter(Boolean);
    if (el.id.startsWith('blank-')) { blank = { ...blank, [el.id.slice(6)]: el.value }; return; }
    if (el.id === 'mode') { series = withMode(series, el.value); draw(); root.querySelector<HTMLSelectElement>('#mode')?.focus(); return; }
    if (el.id === 'next-bans') { nextBans = list(); draw(); return; }
    const bansKey = el.dataset?.['bans'];
    if (bansKey) {
      const [n, t] = bansKey.split('|');
      series = { ...series, games: series.games.map((g) => (g.number !== Number(n) ? g : { ...g, bans: [...g.bans.filter((x) => x.team !== t), ...list().map((champion) => ({ team: t as string, champion }))] })) };
      draw();
      return;
    }
    const key = el.dataset?.['key'];
    if (!key) return;
    const [num, team, player] = key.split('|');
    const games: Game[] = series.games.map((g) =>
      g.number !== Number(num) ? g : { ...g, picks: g.picks.map((p) => (p.team === team && p.player === player ? { ...p, champion: el.value.trim() } : p)) },
    );
    series = { ...series, games };
    draw();
  });

  root.addEventListener('click', (ev) => {
    const id = (ev.target as HTMLElement).id;
    if (id === 'add-game') { series = withNextGame(series); nextBans = []; draw(); return; }
    if (id === 'blank-start') {
      for (const k of ['teamA', 'teamB', 'playersA', 'playersB'] as const) blank = { ...blank, [k]: (root.querySelector(`#blank-${k}`) as HTMLInputElement | null)?.value ?? blank[k] };
      blankStatus = blankProblem(blank) ?? '';
      if (!blankStatus) {
        const names = hooks.names ?? [];
        setData({ kind: 'own', champions: names, history: data.kind === 'own' ? [...data.history, data.series] : [], series: blankSeries(blank, new Date().toISOString().slice(0, 10)), sourceLabel: 'A series entered by hand. Nothing leaves this tab.' });
      }
      draw();
      return;
    }
    if (id !== 'load-sponsor' || !hooks.loadSponsor) return;
    status = 'Loading...';
    draw();
    hooks.loadSponsor.load().then(
      (d) => { status = ''; setData(d); draw(); },
      (e: unknown) => { status = `Could not load: ${e instanceof Error ? e.message : String(e)}`; draw(); },
    );
  });

  setData(initial);
  draw();
}
