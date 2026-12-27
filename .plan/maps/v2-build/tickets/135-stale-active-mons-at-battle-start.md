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
