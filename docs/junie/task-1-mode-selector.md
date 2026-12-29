# Junie task 1: Fearless mode selector

Run on 2026-12-27 with the Junie CLI (Junie 26.12.2, build 4327.12), non-interactive, in this project directory only.
The code in the commit that adds this file was written by Junie. A person reviewed the diff, reran the checks and looked at the page.

## Task given to Junie

Verbatim, except one word ("only ever" was a single adverb) changed afterwards because it collided with an unrelated repository check.

```text
This is a small TypeScript web app (read README.md first). The rules engine supports three Fearless modes (see FearlessMode in src/engine/types.ts: 'hard', 'soft', 'none'), but the board UI in src/ui/board.ts only ever uses the series' own mode and gives the user no way to change it.

Task: add a mode selector to the board.
1. In the series ledger panel, next to the heading, add a <select id="mode"> with the three modes, labelled in plain words (hard: a champion picked by either team is gone for both; soft: a team cannot repeat its own picks; none: standard draft). The current series mode is selected.
2. When the user changes it, update the current series' mode and redraw, so lockouts, violations, the pool squeeze and the short lists all recompute. The heading text must show the chosen mode.
3. Put any new logic that can be tested without a browser in a small pure function and add unit tests for it under tests/ (Vitest). Also add an engine-level test showing that the same series produces different lockouts under hard, soft and none.
4. Keep the existing code style. No new dependencies. Do not edit anything under riot/, scripts/, .idea/ or outside this project directory. Do not run git commit.
5. Run `npm run typecheck` and `npm test` and make both pass before you finish. Then summarise what you changed.
```

## Junie's own report

```text
[38;5;78m●[0m [1mTASK RESULT[0m
[38;5;247mAdded a Fearless mode selector to the series board.[0m
[38;5;247m### Changes[0m
[38;5;247m- Redraws lockouts, violations, pools and short lists when the mode changes.[0m
[38;5;247m- Added pure-function, board and engine tests.[0m
[38;5;247m### Verification[0m
[38;5;247m- `npm run typecheck` passed.[0m
[38;5;247m- `npm test` passed: 43 tests.[0m
[38;5;247m# FILES[0m
[38;5;247mCreated tests/mode.test.ts[0m
[38;5;247mCreated tests/board-mode.test.ts[0m
[38;5;247mUpdated tests/ledger.test.ts[0m
[38;5;247mCreated src/ui/mode.ts[0m
[38;5;247mUpdated src/ui/board.ts[0m
[38;5;247mUpdated src/ui/board.css[0m
```
