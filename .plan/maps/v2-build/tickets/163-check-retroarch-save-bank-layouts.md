---
type: task
blocked_by: [153]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:05:06Z
---

# Check the RetroArch save bank layouts on a running RetroArch

## What to build

HITL. [The save bank work](./153-retroarch-gb-sram-size.md) was tested only against a fake RetroArch. Run Gen 1 on a real RetroArch with the mGBA, Gambatte and SameBoy cores and check what each shows for the saved boxes (see [the report](../assets/153-retroarch-gb-sram-size-report.md)).

## Done when

- [ ] Each core's result is recorded, and any wrong layout is fixed or ticketed.

## Answer

The save bank layouts are right on a running RetroArch 1.22.2. mGBA shows all 12 saved Gen 1 boxes. Gambatte and SameBoy show only the open one.

The check found a different bug, now fixed: mGBA calls a Game Boy game `game_boy_advance`, so the program could not identify any Gen 1 or Gen 2 game on it. The adapter now tells the two apart by the Game Boy logo at `0x104` (decided in auto mode).

Excluded: ticketing the fix separately, since mGBA did not work at all without it.

See [the report](../assets/163-check-retroarch-save-bank-layouts-report.md).
