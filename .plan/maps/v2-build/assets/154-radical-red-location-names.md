# Radical Red location names: amendment for spec §5.5 and amendment 016 §4

Resolves [Radical Red location names: ROM table or vanilla?](../tickets/154-radical-red-location-names.md). `spec.md` and amendment 016 aren't edited here. Build tickets cite this file as "amendment 154".

Decided in auto mode on 2026-12-30. The main thread asked each question with a recommendation, and a grilling subagent answered in the owner's place.

## 1. Decision

`radical-red-4.1` reads its location names from the ROM. This replaces the `"vanilla"` choice in [ticket 144](../tickets/144-radical-red-rom-tables.md).

- **Why.** `"vanilla"` is for a category the hack left alone (§5.5), and Radical Red edited this one. With `"vanilla"`, sections 157 and 188 get the name of a different place.
- **Cost.** Without ROM access, such as on RetroArch's gpSP core, the names are `null`, as species names already are. Fixtures hold no ROM, so a golden can't verify `met.location.name` or `player.location.section.name` for this profile. The existing golden rules already cover both.
- **Excluded.** Keeping `"vanilla"`, because it serves two wrong names. `"vanilla"` with per-ID overrides in the profile, because profiles hold no names (§5.1).

## 2. What the ROM holds

Read from the owner's 4.1 ROM on 2026-12-30.

- The table is FireRed's own `sMapNames` at `0x083F1CAC`: 109 four-byte pointers for map sections 88 to 196. The pointers equal FireRed's. The strings behind them were edited.
- The lookup code around `0x080C4D74` and both words that point at the table (`0x080C0C94`, `0x080C4DB8`) match retail FireRed 1.0. The code subtracts 88 and accepts an index up to 108.
- The word after entry 108 isn't a ROM pointer.
- All 109 strings pass `readText` and `judgeNames`. The longest is 16 characters.
- Every one of the 407 map headers found in the ROM has a section from 88 to 196.

| Compared with our FireRed reference | Names | Example |
| --- | --- | --- |
| Same place, letter case only | 103 | `Pallet Town`, was `PALLET TOWN` |
| Same place, other apostrophe or accented capital | 4 | `Diglett‘s Cave`, was `DIGLETT'S CAVE` |
| Another place | 2 | 157 `Oak‘s Lab`, was `SEVII ISLE 8`. 188 `Oak‘s Lab`, was `MONEAN CHAMBER` |

Each of the two sections is used by one map, 3.52 and 2.27. Whether a player can reach them wasn't checked, and the decision doesn't depend on it.

## 3. `firstId`

A `locations` table gains an optional `firstId`, an integer from 0 that defaults to 0. It is the map section of the table's first entry.

```json
"locations": {
  "base": "0x083f1cac",
  "firstId": 88,
  "count": 109,
  "stride": 4,
  "name": { "kind": "pointer", "maxLength": 32 }
}
```

- The name of section `id` is entry `id - firstId`. An ID below `firstId`, or at or past `firstId + count`, gives `name: null`.
- Both name kinds accept it, `inline` and `pointer`. The other four name tables reject it, because their IDs start at 0.
- The schema rejects `firstId + count` above `0xFD`. Location IDs are one byte, and met locations from `0xFD` up are special values, not map sections.
- Loading, the per-entry checks and the 90% share still work on the table's own entries.
- **Excluded.** `firstId` on every name table, because no other table needs it. A fixed 88 for the FireRed art version, because it hides a fact about the ROM in code. A base moved back by 88 entries, because those words aren't pointers and the whole table would fail.

## 4. Spelling

The API serves the name as the ROM holds it, as it does for species and moves. Official FireRed keeps `PALLET TOWN`, so one place can have two spellings. The API's `.describe()` text for `met.location` and `location.section` says to match on `id`, because `name` is the running game's own spelling.

- **Excluded.** Upper-casing the hack's names. That is a display choice, and the API shouldn't make it.

## 5. `scripts/find-rom-tables`

For a FireRed-style table the script prints the table with `firstId` 88, where it printed `"vanilla"`.

- It counts entries until the first one that isn't a ROM pointer or has no readable string, as it does for Emerald-style tables. Both styles share that walk. They differ in stride, `nameOffset`, `firstId` and the limit.
- The limit is `0xFD - firstId` entries, so 165 for FireRed. It isn't 109, because that would hide a table the hack made longer.
- A note lists the last five names. For a FireRed-style table whose count isn't 109, it adds that FireRed has 109, so the hack changed the table's length or the walk stopped in the wrong place.
- For Emerald-style tables the printed fragment has no `firstId`.

## 6. Text this replaces

| Place | Was | Now |
| --- | --- | --- |
| §5.5, Table | `{ base, count, stride, nameOffset?, name }` | The `locations` table also takes `firstId?` (part 3) |
| §5.5, Failure | "an ID beyond `count`" | For `locations`, an ID outside `firstId` to `firstId + count - 1` |
| Amendment 016 §4, Location names | FireRed-based hacks use a stride of 4 | They also state `firstId` 88 |
| Report 144 | `locations` is `"vanilla"` | A ROM table (part 1) |

## 7. Build work

One ticket, "Read Radical Red's location names from the ROM", type `task`. It isn't blocked, and it blocks [Verify the new formats against real games](../tickets/148-verify-new-formats-on-real-games.md), so the captures decode with the final names. It builds parts 3 to 5 and puts part 3's table in `radical-red-4.1.json`. There is no viewer change, and the API's only change is the text in part 4.

Done when:

- [ ] Schema tests: `firstId` loads on `locations`, the other four tables reject it, and `firstId + count` above `0xFD` fails.
- [ ] Loader tests on synthetic data: the first and last ID resolve, and the IDs just outside give `null`, for a table with `firstId` 88. A table without `firstId` still starts at 0.
- [ ] Script tests: a FireRed-style table of 109 entries, a longer one and a shorter one. The existing test that expects `"vanilla"` changes.
- [ ] `test:local` runs the real loader's checks on the owner's 4.1 ROM: 109 names, 88 `Pallet Town`, 157 and 188 `Oak‘s Lab`, 196 `Celadon Dept.`, and `status.game.names.locations` is `"rom"`.
- [ ] Tests pass in CI.
