# 135 Stale active mons at battle start

## Cause

`CB2_InitBattleInternal` sets `gMain.inBattle` many frames before `BattleIntroDrawTrainersOrMonsSprites` copies the party records into `gBattleMons` (`src/battle_main.c` in pokeemerald, pokefirered and pokeruby). All three have the window.

## Decisions

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| Model for the ticket | Sonnet 5.6, Opus 5.6 | Sonnet 5.6 | owner |
| Signal that `gBattleMons` belongs to this battle | `gBattleStruct->hpOnSwitchout` set at the copy; `gBattleMainFunc`; the active mons match their party records | Match personality and HP against the party records. Ruby never clears `gBattleStruct` between battles, and no profile holds `gBattleMainFunc` or the function addresses | agent |
| When to apply the check | every frame; only a battle's first frame | First frame only, since party HP can differ from battle HP for a moment later on | agent |
| Battlers checked | all four; the first two | The first two, because one loop copies them all | agent |

## Known limits

- Leftovers with the same personality and HP as the new party records still pass.
- Not run on a real game.

## Audit

Council: round 2, APPROVE. claude claude-opus-5-6 9, gemini gemini-4-neon 9. The `gpt` seat was skipped: Copilot credits 17, under the floor of 20.

- Fixed (blocking, gemini): a party index of 6 or more threw instead of holding the frame.
- Fixed (minor, claude): the comment states the limit on matching leftovers.
- Fixed (minor, gemini): the comment's account of when `gEnemyParty` is built.
- Declined (minor, gemini): the skip for an empty battler is not limited to the Safari Zone. The opponent battler is still checked, and all battlers are copied at once.

## Checks

`bun test`: 1137 pass, 1 fail. The failure, "the Lua core runs under Lua 5.3 or 5.4", happens without this change too, because this machine has Lua 5.5. Typecheck and Biome are clean.

CI failed once: the end-to-end battle test gave its wild mon another HP in the party record. The test data was fixed (33ef548) and CI passed.
