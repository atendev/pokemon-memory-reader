# Fix spec §7.8 prize money text for two-opponent battles: decision report

Audit: council APPROVE in round 1. Claude 9, Gemini 10, GPT 9. No problems raised, none declined.

## Decisions

### What §7.8 now says

- **Question.** How should the Gen 3 and CFRU prize money line state the doubling rule?
- **Options.** Name `BATTLE_TYPE_TWO_OPPONENTS` as the exception, or describe the rule by opponent count.
- **Choice.** × 2 only in a double battle against one trainer (`BATTLE_TYPE_DOUBLE` set and one opponent). A two-opponent battle is also a double battle, but each trainer gets its own undoubled amount.
- **Why.** It matches `gen3Trainers` and the `api/` descriptions. FireRed, LeafGreen, Ruby and Sapphire have no two-opponent battles, so a rule by opponent count holds for every Gen 3 profile.
- **Who.** Implementer.

### One line for Gen 3 and CFRU

- **Question.** The ticket's evidence covers pokeemerald only. Does the same rule hold for CFRU, which shares the line?
- **Check.** pokeemerald `GetTrainerMoneyToGive` (`src/battle_script_commands.c`) skips the × 2 when `BATTLE_TYPE_TWO_OPPONENTS` is set. CFRU `CalcPrizeiMoneyForTrainer` (`src/multi.c`, commit b637a27) doubles only `IS_DOUBLE_BATTLE && !(gBattleTypeFlags & BATTLE_TYPE_TWO_OPPONENTS)`.
- **Choice.** Keep one line for both.
- **Who.** Implementer.

### Other places that state the rule

- **Question.** Does another spec line or `api/` description repeat the old rule?
- **Result.** None. `api/src/schemas.ts` and `api/src/types.ts` already state the game's rule, so no code changed. Spec line 583 uses `BATTLE_TYPE_DOUBLE` only to set `format`.
- **Left as is.** The old wording stays in `v2-rebuild/tickets/012-battle-tracker-data-model.md` and in the "What to build" text of ticket 069. Both are historical records. The map Notes send build tickets to the spec, and 069's Answer already records the difference.
- **Who.** Implementer.

## Noticed, outside this ticket

- §7.8 nulls trainer table fields only for link, Tower and Frontier battles. The code from ticket 069 also nulls them for e-Reader, Trainer Hill and secret base battles. Surfaced as a new ticket.
- CFRU keeps trainer B's ID in `ExtensionState.trainerBTrainerId`, not at the vanilla `gTrainerBattleOpponent_B` symbol, and its money code reads `VAR_SECOND_OPPONENT`. A CFRU profile ticket will need this. No ticket opened, since CFRU work has none yet.

## Checks

- `bun test`: 1715 pass, 21 skip, 1 fail. The failure is the known local Lua version test (system Lua 5.5).
- Gates: the commit question to the user was skipped (wayfinder-master child), and CI was left to the master.
