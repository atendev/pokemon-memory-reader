---
type: grilling
blocked_by: [140]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:38:31Z
---

# How should Gen 1-2 boxes treat withdrawn mons and SRAM before the first box change?

## Question

Spec §6.5 ignores the box count, so Gen 1 boxes show withdrawn mons. Before the first box change, SRAM is uninitialised (bit 7 of `wCurrentBoxNum`). See [the report](../assets/140-gen1-player-bag-boxes-battle-report.md). Decide what `boxes` reports for Gen 1 and Gen 2 in both cases.

## Done when

- [x] The decision is written as a spec amendment in `../assets/`, with any code change it needs named.

## Answer

`boxes` follows the game's own bookkeeping. The full decision is [amendment 152](../assets/152-gen1-gen2-boxes.md), and the choices are in [the report](../assets/152-gen1-gen2-box-withdrawn-mons-report.md). (decided in auto mode)

- **Withdrawn mons.** The box's count decides which slots hold a mon, and the rest are `null`. Withdrawing leaves the last mon's bytes behind, so reading by position shows it twice. A count above 20 makes that box unreadable. A bad species below the count is `null` and listed in `corruptSlots`.
- **Before the saved boxes exist.** Until the first box change (Gen 1, bit 7 of `wCurrentBoxNum`) or the first save (Gen 2, `wSavedAtLeastOnce`), every box but the current one is readable and empty, whatever SRAM holds. The game marks those boxes empty before it uses them.
- **Spec error found.** Gen 2's current box is `sBox` in SRAM, not WRAM, so without SRAM access it is unreadable.
- **Staleness.** The "only as fresh as the last save or box switch" claim goes away, because the game never edits another box directly.

Code change: a new task ticket, "Gen 1 boxes follow the box count", covers the Gen 1 decoder, API text and viewer notes. [Gen 2: player, bag, boxes and battle](./142-gen2-player-bag-boxes-battle.md) builds the Gen 2 part.

Excluded: reading by position, clamping the count, reporting never-written boxes as unreadable or decoding their bytes, and a "game in progress" check.
