# 169: garbled names at the Gen 1 and Gen 2 title screen

## Decisions

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| How should zeroed names be read? | end a Game Boy name at `0x00` too; refuse `player` when the name starts with `0x00` | end at `0x00`: no saved name holds it, and `player` keeps reading | agent (auto mode) |
| What does an unnamed Gen 2 box return? | `""`; `null` | `null`, so the viewer shows `Box <n>` | agent (auto mode) |

The Gen 1 and Gen 2 player name reads as `""`, which the viewer already hides.

## Real-game check

mGBA 0.11.0 with no window (Qt offscreen), no save, fresh data folder. Red, Blue, Yellow, Gold, Silver and Crystal 1.1 identified as `exact`. Each gave player name `""`, an empty party, box names `null` and no `U+FFFD` in `player`, `party` or `boxes`.

## Audit

`council-audit` APPROVE in round 1. Claude (claude-opus-5-6) 8, Gemini (gemini-4-neon) 9. GPT skipped: 17 Copilot credits left.

Minor problems, both fixed: the real-game check above was added, and CI ran on the pushed branch. None declined.
