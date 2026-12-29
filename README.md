# Draft Ledger

The Fearless series board for League of Legends coaches: what a best-of series has
already used, what each player has left, and a short list of what they are likely to
reach for next.

Built for the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026, category 2
(draft management).

**Live demo:** https://cloudlabworks.github.io/draft-ledger/ (sample data; load your own
CSV to use it on real games).

## The problem

In a Fearless series a champion picked once is gone for the rest of the series. By
game four most of a player's favourites may be burned, and a draft plan made for game
one no longer applies. Coaches track this by hand between games. Draft Ledger keeps
the ledger, checks it, and shows who is running out of champions.

## What is on the board

1. **Series ledger.** Picks and bans per game. Edit any cell and every later game
   recalculates. Picks that break the rules (locked, banned, duplicated) are flagged,
   and so are names the board does not recognize. A series can also be started from a
   blank form and built up game by game, and the Fearless mode (hard, soft, none) can be
   switched on the board.
2. **Pool squeeze.** For each player: the champions they have actually played in
   recorded series, how many are still available, and a short list of three drawn from
   what they and players with similar pools have picked recently. Bans already made in
   the next game are taken into account. Several names, because the choice stays with
   the coach.
3. **Fearless shift.** How often each player is on one of their three most played
   champions in game 1, 2, 3 and so on, with the number of picks behind each figure.
4. **How often is a short list right?** Three ways of building a short list, replayed
   against what players actually picked, with a held-out split. The panel states its
   own limits.

## Run it

Needs Node.js 22 or newer.

```sh
npm install
npm run dev        # open the address it prints
npm test           # unit tests
npm run build      # type check and production build into dist/
```

In a copy without git history (for example a ZIP download), `npm test` skips two checks
that read the history and says so; a clone runs all of them.

The page opens on a synthetic sample: invented teams, players and champion labels.

### Build variants

| Command | Output | Sponsor-data button |
|---|---|---|
| `npm run build` | `dist/` | yes |
| `npm run build:hosted` | `dist-hosted/` | no |
| `npm run build:hosted:plain` | `dist-hosted-plain/` | no |

Anything hosted publicly uses a build without the sponsor-data button. The repository
bundles no name list: picks are free text and the known names are the ones in your own
file. `npm test` builds all three and checks what each one contains.

## Data

See [DATA.md](DATA.md) for every source and its license. In short:

- The repository contains no real match data, and no numbers derived from any.
- Registered hackathon participants can press "Load hackathon series" to read the
  sponsor's tables from the sponsor's own public repository into the browser tab.
  Nothing is stored or sent anywhere.
- Anyone can load their own games from a CSV with the columns `date, series, game, team,
  player, champion` (one row per pick; leave `player` empty for a ban). The file is read in
  the browser tab only. `samples/own-games-sample.csv` is a made-up example.
- `npm run backtest:grid` reproduces the comparison from a local copy of those
  tables kept outside this repository. DATA.md has the steps.

## What the numbers do and do not show

The comparison panel is one date split of whatever data is loaded, with no confidence
intervals, and it says so on the page. The board does not predict drafts; it narrows
where to look. No result from the sponsor's data is published here: load the data and
the page computes it in front of you. On the synthetic sample the numbers only show that the scoring
works, because the made-up players avoid used champions by design.

## How this was built, and what JetBrains tools did

An AI agent wrote most of this project's code outside the IDE, from a command line.
JetBrains tools did the following:

- IntelliJ IDEA 2026.3.2 holds the project (`.idea` is committed, with shared run
  configurations for test, typecheck and build).
- IntelliJ IDEA's inspections were run on the whole project (`inspect.sh`, Project
  Default profile). Two findings were fixed; the remaining ones
  are false positives (CSS classes that are built in TypeScript strings).
- IntelliJ IDEA's rename refactoring was applied through the IDE's built-in MCP
  server (one symbol).
- The entrant ran the test suite and the production build from IntelliJ IDEA's run
  configurations, and made a commit from the IDE's commit window.
- JetBrains Junie (CLI) wrote two pieces from written tasks: the Fearless mode selector
  with its tests, and the mode wording plus the ledger layout fix. Each task and Junie's
  own report is in `docs/junie/`. That is all the code Junie wrote; everything else is as
  described above.

A longer account of who did what, including what did not work, is in
[AI_SHOWCASE.md](AI_SHOWCASE.md).

This repository began as a single-commit export of the project at version 0.1.0; changes
since then are ordinary commits. The step-by-step commit history behind the list above
is kept by the entrant and is not part of this repository.

## Known gaps

Roles are not shown, because the sponsor's tables do not carry them. The hosted demo
leaves out the sponsor-data button, so it shows the sample and your own CSV only.

## License

Apache-2.0. See [LICENSE](LICENSE).
