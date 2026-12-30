---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:05:06Z
---

# Read Radical Red's location names from the ROM

## What to build

Parts 3 to 5 of [amendment 154](../assets/154-radical-red-location-names.md), with part 3's table in `radical-red-4.1.json`.

## Done when

The list in part 7 of the amendment.

## Answer

Built as amendment 154 parts 3 to 5 describe. `radical-red-4.1` reads 109 location names from the ROM, starting at map section 88, so sections 157 and 188 are `Oak‘s Lab`. `scripts/find-rom-tables` prints the table with `firstId`, and `test:local` runs the server's loader on the owner's ROM, which passes. Nothing was excluded beyond the amendment. [Report](../assets/162-read-radical-red-location-names-report.md).
