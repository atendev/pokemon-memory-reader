# Check the RetroArch save bank layouts on a running RetroArch

## How it was checked

RetroArch 1.22.2 (the official portable build), run with no window, video, audio or input, with the nightly mGBA, Gambatte and SameBoy cores. Nothing was installed on the machine. No game ROM was used: the cartridges were 32 KB MBC3 images generated for the check, with a different fill byte in each of the four save banks. The end-to-end run used the program's RetroArch adapter, read loop and Red profile with the test suite's Gen 1 save, its WRAM written in with `WRITE_CORE_MEMORY` and the cartridge's CRC32 set to Red's.

## Each core

| Core | System id | `0xA000` | `0x16000`-`0x1BFFF` | `0x1C000` | Saved boxes shown |
|---|---|---|---|---|---|
| mGBA | `game_boy_advance` | bank 0, also after the game selects bank 2 | banks 1-3 | unmapped | all 12, correct contents |
| Gambatte | `game_boy` | bank 0 | unmapped | unmapped | only the open box |
| SameBoy, Game Boy cartridge | `game_boy` | bank 0 | other memory | answers | only the open box |
| SameBoy, Color cartridge | `game_boy` | bank 0 | `0x16000` unmapped, `0x18000` and `0x1A000` other memory | answers | not run end to end |

The bank layouts matched what the save bank work assumed.

## The bug found

mGBA gives `game_boy_advance` as the system id for Game Boy games too. The adapter took that as a GBA game, where nothing is mapped, so no Gen 1 or Gen 2 game could be identified on mGBA. The fake RetroArch used `game_boy`, which mGBA never sends.

Fixed: for that system id the adapter reads 4 bytes at `0x104`. A Game Boy cartridge has its logo there (`CE ED 66 66`), and a GBA game shows its BIOS (`A8 02 00 00`). Anything else stays GBA.

## Decisions

Made by the agent in auto mode.

| Question | Options | Choice |
|---|---|---|
| Fix the mGBA platform bug here, or ticket it | fix, ticket | Fix: it is small, and without it the one core that reads every box does not work at all. |
| How to tell the platform | GB logo at `0x104`, GBA header at `0x80000B2` | The logo. It is positive evidence of a Game Boy game, and a GBA core that maps no ROM stays GBA. |
| No reply to that read during the probe | assume GBA, treat as no reply | Treat as no reply and probe again. |

## Audit

One seat, `claude-opus-5-6`: APPROVE, 8, round 1. Gemini was skipped with 1% of its 5-hour quota left, and GPT with 17 Copilot credits left. Two minor problems, both fixed: a platform learned only by a later check now starts a new game, and the README says no real game was used. Nothing declined.

## Checks

Typecheck and lint pass. `bun test`: 2051 pass, 1 fails (this machine has Lua 5.5). Not run in CI.

## Not checked

- No real Pokémon ROM, and no Gen 2 or GBA game end to end.
- Only Linux, and only these core builds.
