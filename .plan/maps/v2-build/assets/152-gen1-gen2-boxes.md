# Gen 1-2 boxes: amendment to spec §6.5 and §7.9

Resolves [How should Gen 1-2 boxes treat withdrawn mons and SRAM before the first box change?](../tickets/152-gen1-gen2-box-withdrawn-mons.md). Cite it as "amendment 152 §N".

It was decided in auto mode on 2026-12-30: the main thread asked and a grilling subagent answered in the owner's place. The game facts come from the pret source (§7). No real game has confirmed them yet.

## 1. Which slots hold a mon

- The box's count byte decides. Slots below the count hold a mon, and every slot from the count up is `null`.
- Why: withdrawing a mon lowers the count, moves the later mons up one slot and leaves the last mon's bytes behind. Reading by position shows that mon twice.
- The species list doesn't decide which slots are used, and the decoder doesn't check that the list ends at the count.
- A count above the format's box capacity (20) makes that box `readable: false`. The other boxes and `currentBox` are unaffected, and a known name is kept.
- Below the count, a species with no National Dex number gives a `null` slot whose index goes in `corruptSlots`. The existing corruption log warns once per box and slot. The test uses the species in the mon's struct.
- Gen 2 takes `isEgg` from the species list (entry 253), as the party decoder does. The species comes from the struct. No other mismatch between the list and the struct counts as corruption.

## 2. Where the current box is

- **Gen 1:** in WRAM at `wBoxCount`, as the spec says. The box number is `wCurrentBoxNum` bits 0-6.
- **Gen 2:** in SRAM at `sBox` (bank 1), not in WRAM. The spec is wrong here. The PC edits `sBox` directly. `wCurBox` and `wBoxNames` are in WRAM.
- The current box always comes from its live copy, never from its numbered saved copy (`sBox1` and up), which is out of date. If the live copy can't be read, the current box is `readable: false`.
- A box number past the last box (Gen 1: 12 or more, Gen 2: 14 or more) makes every box unreadable, with `currentBox` and every box name `null`. This check runs before §3, so junk memory doesn't report empty boxes.

## 3. Before the saved boxes exist

- The game has not yet written the saved boxes in this playthrough while:
  - **Gen 1:** bit 7 of `wCurrentBoxNum` is 0 (no box change yet).
  - **Gen 2:** `wSavedAtLeastOnce` is 0 (no save yet).
- SRAM then holds power-on bytes or an earlier playthrough's boxes, and the game marks every saved box empty before first use. So every non-current box is empty: `readable: true`, all slots `null`, `corruptSlots: []`. The decoder ignores the SRAM bytes, so this also holds when SRAM can't be read.
- The rule never applies to the current box.
- `wSavedAtLeastOnce` is a required region. If it can't be read, the box read fails as any required region does.
- Once the flag is set, SRAM boxes are trusted as stored, with no save checksum check, as the spec says.

## 4. Without SRAM access

| | Current box | Other boxes, flag clear | Other boxes, flag set |
|---|---|---|---|
| Gen 1 | readable (WRAM) | readable, empty | `readable: false` |
| Gen 2 | `readable: false` | readable, empty | `readable: false` |

- `currentBox` and the Gen 2 names still come from WRAM, the resource returns `200` and `features.boxes` stays true.
- `sBox` and each saved box are separate optional regions, so one failed bank doesn't hide the others.
- This replaces the promise that the current box is always available (spec §7.4, and "Support flag" in PC box reading).

## 5. Staleness

The claim that other boxes are "only as fresh as the last save or box switch" goes away in the spec, the API text and the viewer. The PC edits only the current box, and every switch writes it back first, so a non-current box can't be out of date once a save is loaded. The separate explanation of missing SRAM access stays.

Known limits, accepted:

- Before a save is loaded (title screen and main menu), WRAM can be zero, so boxes can read as empty.
- A read that lands inside a box switch can pair the new box number with the old box's mons, or mix the two boxes. The next read corrects it. A subscriber gets that within about a second, and a client that made one `GET` keeps the wrong value until it asks again.

## 6. Changes this needs

Spec text this replaces:

- §6.5: in the table, Gen 2 "Live memory", both "Other boxes" cells and both "Corruption" cells. In the list, the "Gen 1-2 slots are decoded by position" bullet.
- §7.4: the `features.boxes` promise of "data from at least the current box". It now promises only that the format supports boxes.
- §7.9: the "Staleness" bullet, and "the WRAM current box" in "Reads".
- §3.4 "SRAM" (RetroArch) and §11.5 (the note about staleness and missing SRAM access), which follow §4 and §5 above.

**Gen 1 and shared code** (a new task ticket, "Gen 1 boxes follow the box count"):

- `server/src/format/gen1/box.ts`: apply §1 and §3, fill `corruptSlots`, read bit 7 before masking it off, and correct the "by position" comment.
- `api/src/schemas.ts` and `api/src/types.ts`: the `Box` text says only Gen 3 slots are listed as corrupt, and gives a slot count for Gen 3 only.
- `viewer/src/BoxesScreen.tsx` and `viewer/src/boxes.ts`: remove the staleness note and `hasStaleBoxes`, or rename the helper if the unreadable text still needs it. That text says the open box can always be read, which is wrong for Gen 2, and it must also fit a box with a bad count.
- Tests: a leftover mon past the count, counts of 0, 20 and 21, a bad species below the count, bit 7 clear with junk in SRAM, and bit 7 clear with no SRAM. The synthetic Gen 1 memory needs real counts, no gaps and bit 7 set.

**[Gen 2: player, bag, boxes and battle](../tickets/142-gen2-player-bag-boxes-battle.md):** build §1 to §4. The Gen 2 profiles gain `wCurBox`, `wBoxNames`, `wSavedAtLeastOnce`, `sBox` and `sBox1` to `sBox14`.

**[RetroArch shows only the current Gen 1 box](../tickets/153-retroarch-gb-sram-size.md):** its 8 KB of SRAM covers one bank, and Gen 2 keeps `sBox` in bank 1 and the saved boxes in banks 2 and 3, so today no Gen 2 box is reliably readable there.

**[Verify the new formats against real games](../tickets/148-verify-new-formats-on-real-games.md):** check a box after a withdrawal, a new game before its first box change (Gen 1) or save (Gen 2), and the title screen.

## 7. Evidence

From `pret/pokered` `fb444ff`, `pret/pokeyellow` `30b5c7d`, `pret/pokecrystal` `cd787f9` and `pret/pokegold` `d82abcc`. Yellow matches Red, and Gold matches Crystal, in each routine below.

| Fact | Where |
|---|---|
| Withdrawing lowers the count and shifts later mons up | `_RemovePokemon` in `engine/pokemon/remove_mon.asm`, `RemoveMonFromPartyOrBox` in `engine/pokemon/move_mon.asm` |
| Gen 1 erases every saved box on the first change, then sets bit 7 and saves | `ChangeBox` and `EmptyAllSRAMBoxes` in `engine/menus/save.asm` |
| Gen 1 New Game zeroes `wCurrentBoxNum`, so bit 7 is clear even over an old save | `PrepareOakSpeech` in `engine/movie/oak_speech/oak_speech.asm`, which fills `wPlayerName` to `wBoxDataEnd` |
| Gen 1 empties a box by writing only the count and the list end | `EmptySRAMBox` in the same file |
| Gen 2 New Game empties `sBox` and clears `wSavedAtLeastOnce` | `_ResetWRAM` in `engine/menus/intro_menu.asm` |
| Gen 2 erases every saved box on the first save, then sets the flag | `ErasePreviousSave` and `EraseBoxes` in `engine/menus/save.asm` |
| Gen 2's own PC counts every other box as empty while the flag is 0 | `.newfile` in `engine/pokemon/bills_pc.asm` |
| Gen 2's current box is in SRAM | `sBox` in `ram/sram.asm` |
| Gen 2 box moves go through the current box | `MoveMonWOMail_SaveGame` and `MoveMonWOMail_InsertMon_SaveGame` in `engine/menus/save.asm` |

## Excluded

- Reading by position, or using the species list's end marker as the count.
- Clamping a bad count to 20, or failing every box for one bad count.
- Reporting never-written boxes as `readable: false`, or decoding their SRAM bytes.
- Falling back to the current box's saved copy.
- Holding back a changed `currentBox` until two reads agree, and a "game in progress" check.
- Japanese Gen 1, which no profile covers. Its box count and capacity need their own check first.
