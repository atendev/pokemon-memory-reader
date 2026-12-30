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

Branch `wayfinder/v2-build-120` (from `wayfinder/v2-build-master`). Waiting on the owner to run `.handoff/wizard-120.sh`: 16 tier 1 captures on FireRed US 1.0 and Ruby US 1.1, plus 2 optional turn counter captures.

Then: `bunx biome format --write` on the new goldens, delete any leftover draft, set `gen3: true` in `server/src/format/support.ts`, run `bun run coverage`, fix tests that assume Gen 3 is unsupported, tests, type check, lint, deslop, council audit, decision report, commit question. Gen 1, Gen 2 and CFRU stay `false`: they have no profiles to capture with.

Read first: this ticket, `server/test/fixtures/README.md`. No audit round has run.
