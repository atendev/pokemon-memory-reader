# Gen 1 and Gen 2 battle outcomes (ticket 168)

Owner decision, 2026-12-31. It replaces the Gen 1-2 mapping of spec §7.8 for wild battles.

`wBattleResult & 0x3F`, read in the cycle the in-battle flag reads clear:

| Value | Trainer | Gen 1 wild | Gen 2 wild |
| --- | --- | --- | --- |
| 0 | won | won at 0 HP, else unknown | won at 0 HP, else unknown |
| 1 | lost | lost | lost |
| 2 | drew | unknown | ran |

- The games store a run as a draw, and Gen 1 stores a catch that way too (pret/pokered `TryRunningFromBattle` and `ItemUseBall`, pret/pokecrystal `.can_escape`).
- The Gen 1 `wIsInBattle == 0xFF` end marker maps to `lost` (amendment 025 item 4).
- The result is its own read in the battle batch. Fixtures older than it decode as before.
- `drew` needs a link battle, so no fixture covers it.
