---
type: task
blocked_by: []
claimed_by: claude
claimed_at: 2026-12-30T09:38:35Z
---

# Capture tier 1 fixtures and lift the `supported` flags

## What to build

HITL. Surfaced by [Coverage matrix and support gate](./093-coverage-matrix-and-support-gate.md). Every data format ships `supported: false` until it has verified fixtures. Once [the capture tool](./092-fixture-capture-tool.md) exists and the owner has ROMs and an emulator, capture tier 1 fixtures for each format, check them against the game's screens, and set `supported: true` per format. Never commit a ROM or ROM bytes. This waits until the owner says ROMs and an emulator are available.

## Acceptance criteria

- Each lifted format has verified fixtures and goldens, and `docs/coverage.md` regenerates with the new flag.
- The report records the ROM revisions used, not their bytes.
- A format without verified fixtures stays `supported: false`.

## Progress

- Emerald US 1.0: `trainer-battle` (Bug Catcher Lyle, single battle) captured in mGBA and approved by the owner. Gen 3 stays `supported: false`.
- The live server also read the trainer's ROM fields, which a fixture can't hold: Bug Catcher Lyle, prize 48. The owner confirmed both.
- `fixture:approve` writes a golden that `biome ci` rejects on format. Run `bunx biome format --write` on it before committing.
- 2026-12-27: Emerald US 1.0 has all 8 tier 1 states, captured in mGBA and approved by the owner. FireRed US 1.0 and Ruby US 1.0 have none, so Gen 3 stays `supported: false`. The owner has ROMs for Gens 1 to 4.
- `battle.turn` is approved as `null` in the two Emerald battle goldens. Add the turn counter ([136](./136-gen3-turn-counter.md)) before the FireRed and Ruby battle captures.
- The installed `bridges/mgba.lua` in the data folder was an old build that never released a closed client. A script freshly built from the repo worked.
- 2026-12-30: the owner chose Ruby US 1.1 as the Ruby primary revision, because they have no 1.0 ROM. The spec (§12.6) and the coverage matrix say so.

## Handoff

Branch `wayfinder/v2-build-120` (from `wayfinder/v2-build-master`), the latest `wip:` commit. Done: FireRed and Ruby 1.1 captures approved by the owner, `gen3: true`, fixture levels `full`, tests updated. Typecheck and lint pass; the only test failure is Lua 5.5 on this machine.

Council round 1 of 5 (two seats, GPT skipped: Copilot credits low). Claude opus DISAPPROVE 7, Gemini Neon APPROVE 8.
- Open, blocking, both seats: Emerald `trainer-battle-turn-1` has a 1-mon opponent party, but §12.7 needs a partly revealed one. Waiting on the owner to run `.handoff/wizard-120-emerald.sh`.
- Fixed, minor: Emerald capture dates in the report.

Left: biome format the new golden, `bun run coverage`, tests, round 2 to both seats, add the verdict and this finding to the report, commit question. Also surface a ticket: the coverage guard checks slugs and verified fields, not that a state is what its name says.

Read first: this ticket and the report in `assets/`.
