---
type: task
blocked_by: [143]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:43:37Z
---

# Radical Red: read names and species data from the ROM

## What to build

The hack profile, ROM name and species tables (spec §5.5, §5.6), the `scripts/find-rom-tables` script, and `ROM_FIELDS` in `server/test/support/golden-checks.ts`. Include the loader that treats ROM tables as missing in fixture tests.

Follow [amendment 143](../assets/143-radical-red-open-questions.md): part 9 (the profile, its `identify` block and `trainerTables`), the amendment 023 work listed in part 8, and check 1 with the ROM file commands in part 10. The release gate needs the owner's ROM.

## Done when

- [x] `find-rom-tables` prints a profile fragment from the owner's ROM and never writes ROM bytes.
- [x] Names and species data load from a synthetic ROM in tests.
- [ ] Tests pass in CI.

## Answer

Built. The server loads a hack's name, species and move tables from ROM, and `radical-red-4.1` identifies and reads them on the owner's ROM (check 1 of amendment 143 passed). `scripts/find-rom-tables` prints the fragment. The `test:local` hack check, its ledger row and the release-gate rule are in place.

- `locations` is `"vanilla"` and the move count is 1004 where the script prints 1023 (decided in auto mode). See the [report](../assets/144-radical-red-rom-tables-report.md).
- Excluded: viewer notes for unavailable tables (ticket 145), the battle against two trainers and boxes (ticket 148).
- "Tests pass in CI" is left open: CI has not run on this branch.
