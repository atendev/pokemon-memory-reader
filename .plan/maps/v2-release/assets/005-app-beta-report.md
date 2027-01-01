# Release the app beta: decision report

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Update the pinned GitHub actions? | update; leave | leave. All five are on their newest release, each pinned SHA is its tag's commit, and the one advisory (GHSA-cxww-7g56-2vh6) covers `download-artifact` 4.0.0 to 4.1.2 | runner |
| What do the release notes cover? | the template's Highlights and Fixes; what a 1.x user needs | what is new since 1.x, moving from 1.x, supported games, known limits. A rewrite has no list of fixes | runner |
| Which games count as checked? | every profile; only those with real recordings | only those marked `full` in `docs/coverage.md`. The rest are listed as not checked yet | runner |
| Which known problems go in the notes? | none; every one a user can see | the three the user declined in the bug review (A1b, A2, B1), the RetroArch box limit, the open API and its possible changes | runner, A1b after the audit |
| Mention hack profiles in the data folder? | mention; leave out | leave out until the documentation site explains the format | runner |
| Change the README? | leave; fix it | fix it. The notes link to it, it said version 2 "doesn't run yet", and it had no setup steps | runner |
| Is the MIT text shipped for Bun enough? | yes; hold the beta | yes, Bun's own file plus the standard MIT text | user |
| The extra newline in the vendored `LICENSE.md` | remove; keep | remove. The file now has the same SHA-256 as Bun's at `bun-v1.4.2` | user |
| How to test the release before the tag? | wait for the tag; the release workflow's dry run | the dry run, through pull request 108 | runner |

## App checklist, before the tag

| Item | Result |
| --- | --- |
| Smoke jobs | all six pass on f7d2c61, and the dry run's draft job succeeds (Release run 53131825863) |
| "Check the draft's LGPL assets" | runs on a real tag only |
| `check-icon-map` | passes: all 5,058 paths resolve |
| Changelog section | written; the release text builds without `--dry-run` |
| Tier 2 and no-fixture lists | reviewed in the built text. They match `docs/coverage.md` |
| SmartScreen, quarantine, antivirus, best-effort and Rosetta notes | present |
| No terms of our own | none in the release text or the README's new text |

## Checks

- `bun run lint`, `bun run typecheck`, `notices --check` and `coverage --check` pass.
- `bun test`: 2262 pass, 22 skip, 1 fail. The failure wants Lua 5.3 or 5.4 and this machine's default is 5.5. With Lua 5.4, `server/test/bridge` passes, 114 of 114.

## Audit

Council, two seats: claude (`claude-opus-5-6`) and gpt (`gpt-6.1-sol`). Gemini was skipped because its weekly quota was used up.

- Round 1: claude disapproved, 6. The notes said the viewer hides everything the game hasn't shown about the opponent, but it shows a seen Pokémon's held item and all its moves (blocking). A1b was missing from the known limits (minor), and the dry run hadn't finished (minor). gpt approved, 10. Both texts are fixed.
- Round 2: claude approved, 8, with one minor problem: no draft job had finished yet. The merge waits for it. gpt approved, 10.

No problems declined. Skipped gate: none.
