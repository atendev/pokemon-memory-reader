---
type: task
blocked_by: [143]
claimed_by:
claimed_at:
---

# Radical Red: read names and species data from the ROM

## What to build

The hack profile, ROM name and species tables (spec §5.5, §5.6), the `scripts/find-rom-tables` script, and `ROM_FIELDS` in `server/test/support/golden-checks.ts`. Include the loader that treats ROM tables as missing in fixture tests.

## Done when

- [ ] `find-rom-tables` prints a profile fragment from the owner's ROM and never writes ROM bytes.
- [ ] Names and species data load from a synthetic ROM in tests.
- [ ] Tests pass in CI.
