# Decision report: README states that the update check exists

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Does the README belong to a later ticket? | Add it now; park it for a release ticket | Add it now. The README is already v2 text, and no open ticket owns a release README. | main thread |
| Where in the README? | Top-level section; `###` under "Running a downloaded build" | `### Update check` after "Supported targets", next to the other things a downloader meets on first run. | main thread |
| What counts as "sends"? | Spec wording ("no user data") only; the actual request | The actual request: the feed URL, the `User-Agent` with the version, and that GitHub sees the IP address. The IP line is there because "no user data" alone would overstate it. | main thread |
| How to say turn it off? | Setting name only; viewer toggle and `config.json` | Both. The toggle applies live, a hand edit needs a restart (spec §9.4). | main thread |
| List the per-OS `config.json` paths? | List them; point at the startup line | Point at the startup line, which prints the path and says when the file isn't created yet. It can't go stale. | main thread |
| Mention `PMR_UPDATE_CHECK`? | Yes; no | No. `main.ts` marks it as a test and smoke-run hook, and spec §9.3 names `PMR_DATA_DIR` as the only program-specific env var. | main thread |
| Add a test for the paragraph? | Doc test; none | None. Nothing links to the new heading, and the acceptance criterion is lint. | main thread |

## Audit

Council in auto mode (full), two rounds. Verdict `APPROVE`.

| Seat | Round 1 | Round 2 |
| --- | --- | --- |
| claude | APPROVE 9 | APPROVE 9 |
| gpt | APPROVE 8, one minor | APPROVE 9 |
| gemini | interrupted before replying | APPROVE 10 (full diff) |

- gpt, minor: the feed URL left out `?per_page=100`. Fixed in the README.
- Declined problems: none.
- A user Stop, reported as accidental, interrupted the thread during round 1. The gemini seat was restarted in round 2.

## Checks

- `bun run lint` passes.
- `bun test`: 1715 pass, 21 skip, 1 fail. The failure is the known local one (system Lua 5.5, the test wants 5.3 or 5.4).

## Skipped gates

The step 5 commit question was skipped, as the brief says. CI (steps 6 and 7) is the master's.

## Left for later

The README's first paragraph still says v2 "doesn't run yet". That is outside this ticket and should change at the `v2.0.0-beta.1` cut.
