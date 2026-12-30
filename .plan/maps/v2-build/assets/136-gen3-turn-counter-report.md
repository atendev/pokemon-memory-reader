# 136: Gen 3 turn counter, decision report

| Question | Options | Choice | Who |
|---|---|---|---|
| Which address | pret `gBattleResults.battleTurnCounter` or another | `gBattleResults` + 0x13 in Emerald, FireRed/LeafGreen and Ruby/Sapphire (same offset in all three pret `include/battle.h`) | agent |
| What `turn` 1 means | raw counter (0 on the first turn) or counter + 1 | counter + 1, matching the spec's "battle on turn 1" states | agent |
| Old captures lack the new byte | recapture all Emerald fixtures, or replay as the app reads | replay reads the probe first and the frame only in battle, as the read loop does. Only the 4 battle captures need redoing | agent |

The ticket named two fixtures to recapture. There are four: `wild-battle-turn-1`, `trainer-battle-turn-1`, `trainer-battle` and `opponent-spikes`.

Test changes: the generator's `.sym` excerpts gained the `gBattleResults` line from the pinned pret commits, and the Emerald batch range count went from 39 to 40.

## Audit

Council round 1: APPROVE. Claude `claude-opus-5-6` 9, Gemini `gemini-4-neon` 10, no problems. GPT skipped (Copilot credits 17, floor 20).

## Owner captures

The owner recaptured `wild-battle-turn-1`, `trainer-battle-turn-1` and `trainer-battle`, and added `proves-turn-counter`. Approved goldens read turn 1, 1, 2 and 5, so the address and numbering match the game.

| Question | Options | Choice | Who |
|---|---|---|---|
| `opponent-spikes`, hard to set up again | delete or recapture | deleted. No coverage state requires it, so no real-game check of Spikes remains | owner |

Biome reformatted the new goldens (whitespace only, parsed JSON unchanged).
