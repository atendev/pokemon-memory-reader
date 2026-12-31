---
type: grilling
blocked_by: []
claimed_by: claude (atendev)
claimed_at: 2026-12-31T10:57:30Z
---

# How is the code audited, and when is it done?

## Question

The audit covers the package and the server code that serves it. Priority: API usability, code and API readability, performance, then package size. Decide the order, which skills run (such as `council-audit`, `thermo-nuclear-code-quality-review`, `improve-codebase-architecture`), how speed and size are measured, and which breaking changes are allowed before beta.

## Done when

- [ ] Each of the four goals has a way to check it.
- [ ] The skills and their order are listed.

## Answer

Decided by the user on 2026-12-31. The agent chose where the baseline, bug review and trim steps sit in the order.

**Scope.** All server code (`server/src`), the shared code it runs (`internal/`) and the package (`api/`). The web viewer and bridge scripts stay out. This widens the map's earlier "server code that serves it": the user wants the code optimized and trimmed before posting it publicly.

**Order.**

1. **Baseline.** Record speed, running cost and sizes before any change.
2. **Bugs and security.** No listed skill covers a whole-codebase bug hunt, so a fresh reviewer with its own brief goes through all server code, area by area. It covers web requests, local-network access, the any-origin CORS setting and input from emulators and files. Serious problems are fixed before the npm beta.
3. **Usability.** The usability check below, then fixes.
4. **Trim.** Remove unused code, files and dependencies from the server and package.
5. **Readability.** Run `improve-codebase-architecture`, then `thermo-nuclear-code-quality-review`, over the whole codebase in scope, not a diff. The user picks which findings to fix.
6. **Speed, running cost and size.** Fix what the measurements show.
7. **Final check.** Rerun every check below, then one `council-audit` (Claude, Gemini, GPT) over the audit's changes and results.

**Checks, in priority order.**

| Goal | Passes when |
| --- | --- |
| API usability | A fresh agent with only the packed package and README writes four overlays (party, badges, battle HP, one PC box) that work, without reading our source. The user approves the list of public names. |
| Readability | Every serious finding of the strict review is fixed or declined by the user, and the map's comment rules hold. No fixed line limit per file. |
| Speed | A repeatable script with a fake emulator times server receipt of game data to the update being sent. 99 of 100 updates take under 10 ms. PC box read cycles are excluded, as in spec §8.9. |
| Package size | The unpacked size of the packed package is recorded (0.27 MB on 2026-12-31), `schemas.d.ts` is shrunk if the types stay as exact, then CI fails on growth of more than 10% over the new size. |

**Also measured.**

- **Running cost.** Processor use, memory and startup time with the fake emulator. Fix what stands out, then end the audit no worse than that, on the same machine.
- **App size.** Record the built app's size (86 MB on 2026-12-27, mostly the Bun runtime) and have CI fail on growth of more than 10%.

**Breaking changes.** Until the npm beta publishes, package names, types and web addresses may all change, each listed in the release notes. After that, spec §7.1 applies: additions only within `/api/v2`. Overlays built on the app's GitHub beta could break.

**Done.** All checks pass, every finding is fixed or declined by the user with a reason, and the final council approves. The strict review is not repeated until it finds nothing.

Excluded: auditing only the web routes or only the read path, council alone as the audit, a user-only usability read, a 1,000-line file limit, hand timing with a real emulator, a fixed package size limit, work to shrink the Bun runtime inside the app, and rerunning reviews until they find nothing.
