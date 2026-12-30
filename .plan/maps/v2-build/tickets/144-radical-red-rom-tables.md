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

- [ ] `find-rom-tables` prints a profile fragment from the owner's ROM and never writes ROM bytes.
- [ ] Names and species data load from a synthetic ROM in tests.
- [ ] Tests pass in CI.

## Handoff

Branch `t3/radical-red-rom-names-species`, code at `2a01821` (diff base `29883af`).

**Done.** ROM table loader (`server/src/romtables/`), its wiring into the read loop and `status`, the `radical-red-4.1` profile, `scripts/find-rom-tables.ts`, the `test:local` hack check, ledger row and release-gate rule, hack ROM fields in `golden-checks.ts`, and tests. The `test:local --record` row came from the owner's ROM (`~/Documents/emulators/roms/Pokemon Radical Red 4.1.gba`). On that ROM every declared table loads and passes its checks.

**Checks.** Typecheck and lint pass. Two local test failures also happen without this work: Lua here is 5.5, and `pollHz > the configured rate sets the tick interval` needs more than 5 s (passes with `--timeout 30000`).

**Left, in order.**
1. `deslop` on the diff.
2. `council-audit`, round 1. No rounds used yet.
3. Check 1 of amendment 143 part 10: the live reads, including the bag at `0x0203BB20` and `0x0203988C`. mGBA 0.11 is installed, so try the `virtual-desktop` skill with a copy of the ROM and save; otherwise ask the owner.
4. Write the decision report, resolve the ticket, commit, push, return `DONE`.

**Decisions so far (decided in auto mode).**
- `locations` is `"vanilla"`: the ROM's names start at map section 88 and a name table can't state a first ID. Reference names are upper case, the hack's are mixed case. Surface a grilling ticket.
- Move count is 1004, not the script's 1023, because the later entries are debug menu text.
- The `cfru` `addresses`, `bag`, `player` and `constants` schemas are built here so the profile loads. Ticket 145 also lists them.
- Viewer notes for unavailable `locations` and `moveData` are left to ticket 145.
- `{POKEBLOCK}` glyphs are added to the ROM name charmap only, or Radical Red's item table fails.
- `HAND_WRITTEN` in `plan.ts` stops the generator deleting the profile.

**Read first.** `server/src/romtables/load.ts`, `server/src/loop/read-loop.ts` (`adopt`), amendment 143 parts 9 and 10.
