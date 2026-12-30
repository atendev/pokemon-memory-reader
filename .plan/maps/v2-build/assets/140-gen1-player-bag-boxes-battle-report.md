# Gen 1: player, bag, boxes and battle

## Decisions

All were made by the agent in auto mode, and the council audited them.

| Question | Options | Choice |
|---|---|---|
| Which box slots count? | the count byte, or every slot by position | By position (spec §6.5). A species with no Pokédex number is an empty slot. |
| Which bag pairs count? | all 20, or `wNumBagItems` | `wNumBagItems`, since the list leaves old pairs behind. A count above 20 fails. |
| Outcomes, turn, modes | read `wBattleResult` now, or wait | `unknown`, `null` and `[]` until fixtures. `0xFF` ends the battle. |
| Trainer fields | | `id` from `wTrainerNo`, `classId` from `wTrainerClass`, `name` from `wTrainerName`. `className`, `prizeMoney` and `items` are `null`. |
| Trainer party | | `ot` is `null` and only the mon on the field has a nickname, because the game writes neither. The active mon's HP and status are overlaid. |
| Wild mon | | Built from the battle struct. |
| Toxic | | Bit 0 of `wXBattleStatus3`. |
| Battle types 1, 2, 4 | | No player battler. |
| How to tell a wild `wEnemyMon` is stale | `wCurOpponent`, or `wEnemyMonSpecies2` | `wEnemyMonSpecies2`. `wCurOpponent` is 0 in a random encounter (pret/pokered `InitBattle`). |

## Audit

One seat (`claude-opus-5-6`). Gemini was skipped with 1% of its 5-hour quota left, and GPT with 17 Copilot credits left.

- Round 1: DISAPPROVE, 5. Blocking: random wild battles never went active. Minor: the synthetic wild battle hid it. Both fixed in `67cbb83`, and the new tests fail on the old code.
- Round 2: APPROVE, 9. No problems.

No problem was declined.

## Checks

Typecheck, lint, `notices --check` and `coverage --check` pass. `bun test`: 1941 pass and 2 fail, the same two as before this ticket (this machine has Lua 5.5, and the `pollHz` timing test). Nothing was run in CI or against a real game.

## Open

- Spec §6.5 ignores the box count, so Gen 1 boxes show withdrawn mons. Before the first box change SRAM is uninitialised (bit 7 of `wCurrentBoxNum`).
- The RetroArch adapter gives Game Boy games 8 KB of SRAM (`server/src/adapter/retroarch/protocol.ts`), so only the current box is readable there.
