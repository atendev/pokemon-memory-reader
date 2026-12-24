---
type: task
blocked_by: []
---

# FireRed battle verification on a real game

## What to build

HITL. [FireRed and LeafGreen profiles](./077-firered-leafgreen-profiles.md) builds the FireRed `battle` block from pokefirered symbols with no ROM to check it. When the owner has a FireRed ROM and an emulator, run a real battle against the tracer and compare the `battle` resource with the game's own screens. This waits until the owner says a ROM and emulator are available. Never commit a ROM or ROM bytes.

## Acceptance criteria

- A wild and a trainer battle match the game on species, HP, moves and outcome.
- Any wrong symbol or offset found is fixed in the generator definition and regenerated.
- The report records the ROM revision used, not its bytes.

## Answer

A rival battle and a wild battle on FireRed US 1.0 matched the owner's screen recording on species, levels, HP, moves, PP and outcome. No symbol or offset in the profile was wrong, so nothing was regenerated. One mismatch: the rival's name reads TERRY instead of the save's GARY, which is [ticket 134](./134-firered-rival-name.md). Losses, doubles, status, field effects, FireRed 1.1 and LeafGreen were not exercised. [Report](../assets/102-firered-battle-verification-report.md).

Timing: unavailable (wf-time.py found no transcript for this thread).
