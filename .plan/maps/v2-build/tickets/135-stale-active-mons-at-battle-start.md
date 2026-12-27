---
type: task
blocked_by: []
claimed_by: claude
claimed_at: 2026-12-27T19:02:07Z
---

# Battle resource shows the previous battle's active mons at the start of a battle

## What to build

Surfaced by [Ruby and Sapphire battle verification](./113-ruby-sapphire-battle-verification.md). On Ruby US 1.1, one sample at the start of a wild battle reported the new opposing party (Wurmple level 2) with the previous battle's active mons (a fainted level 3 Wurmple at 0 of 15 HP, and the player's old speed stage). The in-battle flag and the party are set before the game copies the new `gBattleMons`. The next sample was right. Find in pret which signal says the active mons belong to this battle, and hold the frame back until then. Check whether Emerald and FireRed share the window.

## Acceptance criteria

- A synthetic read with a new party and leftover `gBattleMons` doesn't report the leftover mons.
- The signal used cites pret.

## Answer

A battle's first frame is now held back until the active mons of both sides match their party records on personality and HP. The game sets the in-battle flag before `BattleIntroDrawTrainersOrMonsSprites` copies those records into `gBattleMons`, in Emerald, FireRed and Ruby alike (pret `src/battle_main.c`). `hpOnSwitchout` was excluded because Ruby never clears it between battles, and `gBattleMainFunc` because no profile holds it. Leftovers with the same personality and HP still pass, and the fix has not run on a real game. [Report](../assets/135-stale-active-mons-at-battle-start-report.md).
