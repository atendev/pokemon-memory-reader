---
type: task
blocked_by: []
claimed_by: claude
claimed_at: 2026-12-30T09:16:43Z
---

# Read the Gen 3 battle turn counter

## What to build

Surfaced by [Capture tier 1 fixtures](./120-capture-tier1-fixtures-and-lift-supported.md). `battle.turn` is `null` for Gen 3 because no counter address is verified (spec §7.8, §12.7). Add the address to the Gen 3 profiles and decode it. pret's `gBattleResults.battleTurnCounter` is the candidate, not yet checked. Do it before the FireRed and Ruby battle captures, so those aren't captured twice.

The Emerald `wild-battle-turn-1` and `trainer-battle-turn-1` fixtures don't hold the new region and their goldens say `turn: null`. The owner recaptures and reapproves both, from quick saves if they made them. Agents never edit a golden.

## Acceptance criteria

- The generator writes the address for every Gen 3 profile with provenance.
- A `proves-turn-counter` fixture past turn 1 verifies `battle.turn`, approved by the owner.
- Existing replay tests pass.

## Handoff

Waiting for the owner's captures. Branch `wayfinder/v2-build-136` (cut from `wayfinder/v2-build-master`, not pushed), code at `b4f6233`.

Done: address, decoder, tests, deslop, council round 1 APPROVE (no open problems).

Left, in order:
1. Owner runs `bash .handoff/wizard-136.sh` with mGBA open: 4 recaptures and `proves-turn-counter`.
2. Check the draft turn matched the game. If not, the numbering or address is wrong.
3. `bun test` (only the local Lua 5.5 version test should fail), `bun run coverage`, commit the fixtures.
4. Commit question (merge target is the master branch, never `main`), CI, resolve the ticket.

Read first: `.plan/maps/v2-build/assets/136-gen3-turn-counter-report.md`.
