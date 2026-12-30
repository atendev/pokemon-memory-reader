---
type: grilling
blocked_by: [144]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:49:32Z
---

# Radical Red location names: ROM table or vanilla?

## Question

The profile keeps `locations: "vanilla"`. The ROM's names start at map section 88 and a name table can't state a first ID, and reference names are upper case while the hack's are mixed case. See [the report](../assets/144-radical-red-rom-tables-report.md). Decide whether to read them from the ROM.

## Done when

- [x] The decision is written as a spec amendment in `../assets/`, with any build work ticketed.

## Answer

Read them from the ROM. [Amendment 154](../assets/154-radical-red-location-names.md) holds the details, and the [report](../assets/154-radical-red-location-names-report.md) lists every choice.

- **Source.** The profile declares FireRed's table at `0x083F1CAC`, 109 names. On the owner's ROM, sections 157 and 188 are `Oak‘s Lab`, where `"vanilla"` gives the name of another place. The other 107 differ only in spelling. Excluded: keeping `"vanilla"`, and name overrides in the profile. (decided in auto mode)
- **First ID.** The `locations` table gains an optional `firstId`, 88 here and 0 by default. Excluded: `firstId` on every table, a fixed 88 in code, and a padded base. (decided in auto mode)
- **Spelling.** The API serves the ROM's own spelling, and its docs say to match on `id`. Excluded: upper-casing. (decided in auto mode)
- **Script.** `find-rom-tables` prints the whole table with `firstId` 88 and says so when the count isn't FireRed's 109. (decided in auto mode)
- **Follow-up.** One build ticket, which blocks [Verify the new formats against real games](./148-verify-new-formats-on-real-games.md). (decided in auto mode)
