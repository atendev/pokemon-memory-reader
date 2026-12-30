# Decision report: Gen 1: identify the game and read the party

Auto mode. No question reached the owner. All choices below were made by the implementer.

| Question | Options | Choice |
|---|---|---|
| Where do the Gen 1-2 header checksums come from? | owner's ROMs (not available) / public dumps | Public dumps (spec §5.3 says hand-written): Red 0x91E6 and Yellow 0x047C from Data Crystal, Blue 0x9D0A from the Game Boy hardware database. Not checked against a ROM yet. Exact hash matching does not depend on them. |
| Blue profile | `extends` Red (the spec's example) / generated in full | Generated in full, so every address comes from Blue's own symbol file. |
| Which SHA-1 lines of pret's `roms.sha1`? | all / the retail build only | Retail only. The list also holds debug builds and patches. |
| Item names | ship now / with the bag decoder | With the bag decoder. A Gen 1 party mon holds no item. |
| Reading a bad party | decode anyway / fail | A count above 6, or species 0 or 0xFF inside the count, fails. Gen 1 has no checksum. The species list is not cross-checked. |
| Support flag | on / off | Off until real captures (spec §12.8). |

## Audit

Council round 1. Claude (claude-opus-5-6): APPROVE, 8, one minor problem, fixed: bytes 0xED and 0xF0 decoded to the town-map and naming-screen glyphs. Gemini failed twice on its quota and was skipped. GPT was not seated (Copilot credits 17 of the 20 needed). No problems declined.

## Checks

`bun run lint` and `bun run typecheck` pass. `bun test` has one local failure: the bridge test wants Lua 5.3 or 5.4 and this machine has 5.5. `pollHz > the configured rate sets the tick interval` timed out in some runs, also on a clean checkout of the base commit. Not run: CI (the master does that) and any real ROM.
