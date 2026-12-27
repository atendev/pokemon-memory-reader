---
type: task
blocked_by: []
claimed_by: wfr-v2-build-113-1798133033
claimed_at: 2026-12-24T17:24:09Z
---

# Ruby and Sapphire battle verification on a real game

## What to build

HITL. [Ruby and Sapphire profiles](./078-ruby-sapphire-profiles.md) builds the `battle` block and the `constants` layout values (in-battle byte at `gMain+0x43D`, spikes offset, money multiplier, 4-byte money entries) from pokeruby symbols with no ROM to check them. When the owner has a Ruby or Sapphire ROM and an emulator, run a real wild and trainer battle against the tracer and compare the `battle` resource with the game's screens. This waits until the owner says a ROM and emulator are available. Never commit a ROM or ROM bytes.

## Acceptance criteria

- A wild and a trainer battle match the game on species, HP, moves, outcome and prize money.
- Any wrong symbol or constant is fixed in the generator definition and regenerated.
- The report records the ROM revision used, not its bytes.

## Answer

Wild and trainer battles on Ruby US 1.1 matched the owner's screen recording on species, levels, HP, moves, PP, outcome and the 300 prize money. No symbol or constant was wrong, so no profile was regenerated. One decode bug was fixed: the `PKMN` ligature in the trainer class name came out as replacement characters. A brief stale read at battle start is [ticket 135](./135-stale-active-mons-at-battle-start.md). Sapphire and the other Ruby revisions were not exercised. [Report](../assets/113-ruby-sapphire-battle-verification-report.md).

Timing: unavailable (wf-time.py found no transcript for this thread).
