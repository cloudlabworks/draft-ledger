# Data sources

Every data source this project touches, and its license.

| Source | What | License | In this repository |
|---|---|---|---|
| `src/engine/synthetic.ts` | Made-up series: invented team, player and champion labels from a seeded generator | Apache-2.0, same as the code | Yes. The only match data in the repository |
| `samples/own-games-sample.csv` | Made-up scrim series between two invented teams with invented champion labels, to show the CSV format | Apache-2.0, same as the code | Yes |
| Hackathon sponsor tables (`meta/games.csv`, `meta/rosters.csv` in `cloud9esports/stl-hackathon-2026-grid-starter`) | Real series: per game, team, player and champion | Proprietary. Registered participants only, for building and submitting the project, during the hackathon only. No redistribution | **No.** Read at run time from a path outside this repository by `npm run backtest:grid`, which prints aggregate numbers only. The page can also read the tables straight from the sponsor's public repository into the visitor's browser tab, on a button click, and computes everything in memory |

No real match data is committed or bundled. Hackathon sponsor data is licensed for
hackathon use only and may not be redistributed; it is not in this repository, in its
history, or in any build output.

## What the synthetic backtest does and does not show

`npm test` prints a backtest over 300 generated series. In the generator, players pick
from a fixed pool and avoid champions the series has already used, so a short list that
removes locked champions wins by construction. Those numbers show that the ledger, the
pools and the scoring work. They are not evidence about real teams.

## Reproducing the real-data backtest

`npm run backtest:grid` does nothing unless the environment variable `GRID_META_DIR` names a
directory that holds the sponsor's `games.csv` and `rosters.csv`. Without it the run reports
"1 skipped" and prints a line saying so. Registered hackathon participants can run it like this:

```sh
# 1. A directory outside this repository (and outside any git repository)
mkdir -p ~/hackathon-data/cloud9-2026-grid-meta
cd ~/hackathon-data/cloud9-2026-grid-meta

# 2. The two tables, from the sponsor's public repository
BASE=https://raw.githubusercontent.com/cloud9esports/stl-hackathon-2026-grid-starter/main/meta
curl -sS --compressed -O "$BASE/games.csv" -O "$BASE/rosters.csv"

# 3. From this project's directory
GRID_META_DIR=~/hackathon-data/cloud9-2026-grid-meta npm run backtest:grid
```

The output is aggregate numbers only. Do not copy the tables into this repository.
