# RetroArch and Game Boy PC boxes

## Decisions

All were made by the agent in auto mode.

| Question | Options | Choice |
|---|---|---|
| Can RetroArch give the other boxes? | report them all unreadable, or read them where a core maps them | Read them on the mGBA core, which maps SRAM banks 1-3 at `0x16000`. Other cores report them unreadable. |
| How to tell the core, when `GET_STATUS` names only the system | trust whatever answers at `0x16000`, or check the layout first | One guard read of `0x1C000` before any read past bank 0. An answer there means the range below is not SRAM, as on SameBoy, which returns WRAM. |
| Gambatte can run a long read past bank 0 | use it, or not | Not used. RetroArch 1.22.2 and master cap differently, and master's 16 KiB stops short of bank 3. |
| Gen 2 on Gambatte and SameBoy | | No box is readable, the open one included (it is in bank 1). Documented in the README. |
| A game with more than 32 KB of SRAM | | It would answer the guard read and show those boxes unreadable. No Gen 1-2 profile covers one. |

## Evidence

Read from current upstream sources, not run against a RetroArch.

| Fact | Where |
|---|---|
| `READ_CORE_MEMORY` resolves addresses through the core's memory map | RetroArch `command.c` (v1.22.2 and master), `libretro-common/memory/memdesc.c` |
| mGBA maps banks 1-3 at `0x16000` | `libretro/mgba` `src/platform/libretro/libretro.c`, `_setupMaps` |
| Gambatte maps one window at `0xA000`-`0xBFFF` | `libretro/gambatte-libretro` `libretro.cpp`, `retro_load_game` |
| SameBoy maps 8 KB of cart RAM, and its WRAM descriptor answers higher addresses | `libretro/SameBoy` `libretro/libretro.c`, `retro_set_memory_maps` |

## Audit

One seat (`claude-opus-5-6`). Gemini was skipped with 1% of its 5-hour quota left, and GPT with 17 Copilot credits left.

- Round 1: APPROVE, 8. One minor problem: the guard read and the batch each got the full timeout. Fixed in `f888546`.

No problem was declined.

## Checks

Typecheck and lint pass. `bun test`: 2038 pass, 1 fails (this machine has Lua 5.5). Not run in CI.

## Open

- No running RetroArch has confirmed any core's layout.
- On SameBoy in original Game Boy mode, the one-byte guard read lands past the core's own buffer.
