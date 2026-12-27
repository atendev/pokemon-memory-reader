---
type: task
blocked_by: []
---

# FireRed and LeafGreen rival battles show the placeholder name

## What to build

Surfaced by [FireRed battle verification](./102-firered-battle-verification.md). The `battle` resource reports the rival as TERRY, the ROM trainer table's placeholder, while the game prints the name stored in save block 1. In pokefirered, `battle_message.c` substitutes `gSaveBlock1Ptr->rivalName` for the rival and champion trainer classes. Confirm the classes and the field's offset in pret, then have the FireRed and LeafGreen profiles declare what the decoder needs and use the saved name for those classes, both in the active battle and in `lastBattle`. Ruby, Sapphire and Emerald rivals have fixed names and don't change.

## Acceptance criteria

- A synthetic FireRed rival battle reports the save's rival name, and a non-rival trainer keeps the table name.
- The offset and class IDs cite pret and come from the generator definition.

## Answer

FireRed and LeafGreen (US 1.0 and 1.1) report the saved rival name for trainer classes 81, 89 and 90, in `battle` and `lastBattle` (commit f7cac30, CI green). The generator definition declares `constants.rivalNameOffset` 0x3A4C and the three class IDs, from pokefirered `include/global.h` and `include/constants/trainers.h`, matching `src/battle_message.c`. The name is read with the battle extras. An unread or empty saved name gives a null name, not the table's TERRY. Ruby, Sapphire and Emerald declare none of these and are unchanged. Not tried on a real ROM.
