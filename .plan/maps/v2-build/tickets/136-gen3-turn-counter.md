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
