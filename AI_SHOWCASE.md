# How AI built Draft Ledger, and where JetBrains tools did the work

Case study for the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026 bonus prize (Best
AI-Powered Workflow Story). It holds no number derived from the sponsor's data.

## The short version

Draft Ledger was built by one person directing AI agents. A command-line agent wrote most of the
code. JetBrains Junie wrote two features from written tasks. IntelliJ IDEA was the place where
the work was checked: inspections, a refactoring, the test and build runs, and a commit by the
entrant. This page says exactly who did what, including what did not work.

## Who did what

| Work | Done by | Evidence in this repository |
|---|---|---|
| Rules engine, adapters, page, most tests | AI agent, command line | `src/`, `tests/` |
| Fearless mode selector and its tests | JetBrains Junie (CLI) | `docs/junie/task-1-mode-selector.md` |
| Mode wording and ledger layout fix | JetBrains Junie (CLI) | `docs/junie/task-2-mode-wording-and-layout.md` |
| Project model and shared run configurations | IntelliJ IDEA 2026.3.2 | `.idea/` |
| Whole-project inspections, two findings fixed | IntelliJ IDEA | `.idea/inspectionProfiles/`, README |
| One rename refactoring through the IDE's MCP server | IntelliJ IDEA | README |
| Test run, production build and one commit from the IDE | The entrant | README |

## How a Junie task was written

Each task was written the way you would brief a colleague, and the full text is kept next to
Junie's own report. A task has four parts:

1. What is wrong or missing, in the product's own words ("with mode none the heading reads
   'none Fearless', which is wrong").
2. Where the change belongs, and where new logic must go so it can be tested without a browser.
3. What not to touch: named folders, no new dependencies, no commits.
4. The commands that must pass before Junie reports back: type check and tests.

Junie's report then lists the files it changed and how it checked the result. The diff was then
reviewed, the checks were run again and the page was looked at before the commit. Nothing Junie
wrote was kept on its report alone; each record in `docs/junie/` says so.

## Three places where AI found the problem, not just wrote the code

- **The first short list lost its own test.** The agent built a replay against held-out series
  and found that my first ranking was beaten by a different one. It also found that the first
  comparison had flattered my list because its only opponent ignored locks. The ranking was
  replaced and the comparison stayed on the page.
- **A blank hosted page.** A browser check of the built page under a project path rendered
  nothing. The cause was an absolute asset path. One line fixed it, and the live address was then
  checked in a browser.
- **A test that failed once in a while.** The agent measured start and end times per test file
  and found one file rebuilding the output while another read it. Test files now run one after
  another, and the measured overlap is zero.

## Guardrails that made agent work safe to publish

- A leak check compares every tracked file, the build output and the full git history against
  the identifiers in the sponsor's licensed tables. It refuses to pass if it is not given the
  list, so a missing input cannot look like a clean result.
- The check was proven before it was trusted: an identifier planted in a clone made it fail.
  Its refusal to run without the list, or outside a git repository, is covered by unit tests.
- Claims about tools are limited to what a committed file shows. Where the public history is a
  single-commit export, this page says so.

## What did not work

- An attempt to have the agent start a Junie task inside the IDE by driving its window failed,
  and was stopped. Junie was run from its command line. No part of this project claims
  Junie ran inside the IDE.
- JetBrains Air was not used.

## What I would tell another team

Give each tool the job it is checked on. The agent writes; the IDE inspects, refactors and
runs; Junie takes a bounded task with a stated done-check; a person reads the diff and owns the
commit. Write down the split while you work. It costs minutes and it is the only version of
the story a judge can verify.
