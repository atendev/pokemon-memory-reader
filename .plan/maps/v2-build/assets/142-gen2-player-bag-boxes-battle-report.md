# Gen 2 player, bag, boxes and battle: decision report

All decisions were made by the implementer in auto mode. No questions went to the owner.

| Question | Options | Choice |
|---|---|---|
| Landmark for `location.section` (amendment 017 §4) | read `wCurLandmark`; a generated map table | Generated table by map group and number. Gold and Silver have no `wCurLandmark` symbol. Landmark names are now kept for all three games. |
| TM and HM item IDs | hard-code; generate | Generated from `constants/item_constants.asm`. The run fails if Gold and Crystal disagree. |
| A pocket count above capacity | clamp; fail | `bag` fails for the cycle. |
| Trainer `name` and `className` | read ROM; use RAM | The game keeps only the class name in RAM (`wOTClassName`), so `name` is null. For `RIVAL1` the buffer holds the rival's name, so it fills `name` and `className` is null. |
| Trainer `prizeMoney`, outcomes, turn, modes | read now; wait | null, `unknown`, null and `[]` until fixtures (spec §7.8). |
| Trainer `items` | | The two `wEnemyTrainerItem` bytes, used ones left out. |
| Trainer party | | `ot` null, only the mon on the field has a nickname, its HP and status come from the battle. The game writes no nickname for the opponent's party. |
| Battles with no player mon | | Battle types 2 (debug) and 3 (catching tutorial). |
| Fixture anonymizer | Gen 2 party only; all new regions | Player name and ID, both box kinds and both battle parties. Trainer IDs are now compared with the player's, as in Gen 1. The rival's name is left, as in Gen 1. |
| Is Gen 2 marked supported? | yes; no | No, until real captures ([148](../tickets/148-verify-new-formats-on-real-games.md)). |

## Audit

One seat (`claude-opus-5-6`). Gemini was skipped with 1% of its 5-hour quota left, and GPT with 17 Copilot credits left.

- Round 1: DISAPPROVE, 6. Blocking: the Storm and Mineral badges were named the wrong way round (the game numbers Mineral bit 4). Minor: the badge test could not catch it. Both fixed in `2c37212`.
- Round 2: APPROVE, 9. No problems.

No problem was declined.

## Checks

Typecheck, lint, `notices --check` and `coverage --check` pass. `bun test`: 2073 pass and 1 fails, the Lua harness test, because this machine has Lua 5.5. Nothing was run in CI or against a real game.

## Open

- The RetroArch adapter gives Game Boy games 8 KB of SRAM, and Gen 2 keeps its boxes in banks 1 to 3, so no box is readable there ([153](../tickets/153-retroarch-gb-sram-size.md)).
- The landmark table gives special maps (landmark 0) no name, where the game shows the map the player came from.
