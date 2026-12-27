# 061 Radical Red box storage layout

Tested 2026-12-24: Radical Red 4.1 on mGBA 0.10.5, with the owner. Four Pokémon in boxes 1 (slots 1 and 2), 24 and 25, saved, then one box 1 Pokémon moved to box 20 and saved again. The live check read one EWRAM and IWRAM dump from the second state. Both saves were scanned. The owner's screen recording of the four summaries was the ground truth. No ROM, save or dump bytes are committed.

CFRU source means Skeli789/Complete-Fire-Red-Upgrade at b637a27, `src/pokemon_storage_system.c`.

## Record

58 bytes (0x3A), little-endian, plain, no checksum.

| Offset | Field |
| --- | --- |
| 0x00 | personality u32 |
| 0x04 | otId u32 |
| 0x08 | nickname[10] |
| 0x12 | language |
| 0x13 | flags byte (as in `BoxPokemon`) |
| 0x14 | otName[7] |
| 0x1B | markings |
| 0x1C | species u16 (CFRU internal ID, not National Dex) |
| 0x1E | heldItem u16 |
| 0x20 | experience u32 |
| 0x24 | ppBonuses |
| 0x25 | friendship |
| 0x26 | pokeball |
| 0x27 | four 10-bit move IDs, move1 in the low bits (5 bytes) |
| 0x2C | EVs: hp, atk, def, spe, spa, spd |
| 0x32 | pokerus |
| 0x33 | metLocation |
| 0x34 | metInfo u16 (level in the low 7 bits) |
| 0x36 | IV word u32: five bits each hp, atk, def, spe, spa, spd, then isEgg, hiddenAbility |

PP is not stored. The game recomputes it on withdraw (`CalculatePPWithBonus`). An empty slot has species 0.

Matched against the screens on all four Pokémon: species, nickname, OT, nature (`personality % 25`), move1 and move2, met level and met location. Experience and all six IV grades matched on three. The box 24 Pokémon's skills page showed blank in the recording, so its two values are decoded but unchecked.

Not matched against a screen: move3 and move4 (none set), heldItem (none), EVs (all 0), ppBonuses, the egg and hidden ability bits, friendship, pokerus, markings. These rest on the CFRU source. The ball byte read 3 for a Poké Ball, which is not the Gen 3 item order (Poké Ball is 4 there), so CFRU needs its own ball mapping.

## RAM

30 slots per box, 25 boxes. Addresses are fixed: in the dump the three save block pointers held the FireRed base addresses (`gSaveBlock1` 0x0202552C, `gSaveBlock2` 0x02024588, `gPokemonStorage` 0x02029314).

| Boxes (1-based) | Address | As an offset | Seen live |
| --- | --- | --- | --- |
| 1-19 | 0x02029318 | `gPokemonStorage+4` | box 1 slots 1, 2 (slot 2 from the first save) |
| 20-22 | 0x0203CB44 | fixed | box 20 |
| 23-24 | 0x02027434 | `gSaveBlock1+0x1F08` | box 24 |
| 25 | 0x02024638 | `gSaveBlock2+0xB0` | box 25 |

Box `b` within a run starts `(b - first) * 1740` bytes after the run's address. Boxes 2-19, 21-23 rest on the source and that stride.

Inside `gPokemonStorage` (0x83D0 bytes, same size as vanilla):

- `+0x0000` currentBox (read 19 with box 20 open).
- `+0x8128` wallpapers of boxes 15-25, one byte each, ascending.
- `+0x8344` names of boxes 1-14, 9 bytes each, ascending.
- Names of boxes 15-25 run backwards from there: box `n` is at `+0x8344 - (n - 14) * 9`.
- `+0x83C2` wallpapers of boxes 1-14.

All 25 default names and both wallpaper runs were found at these offsets.

## Save

For reference only, since the reader reads RAM. Save sections carry 0xFF0 bytes each: section 0 is `SaveBlock2`, 1-4 are `SaveBlock1`, 5-13 are `PokemonStorage`. Records can straddle two sections.

| Box | Where in the save |
| --- | --- |
| 1-19 | sections 5-13 |
| 20-22 | flash sectors 30 and 31, which mirror 0x0203C038 upward (box 20 slot 1 at sector 30 +0xB0C) |
| 23-24 | `SaveBlock1` sections |
| 25 | section 0 +0xB0 |

## What to declare

**`cfru` box decoder (format code).** Record size 58, 25 boxes, 30 slots, the four runs and the name and wallpaper offsets above. It reads four regions, 44,184 bytes in total (33,744 + 5,220 + 3,480 + 1,740), inside the 64 KiB and 512-range caps. A `currentBox` of 25 or more makes every box unreadable. No checksum, so no slot is ever reported corrupt on that basis. `gen3Boxes` and its 14-box constants can't be reused, and the registry's box count has to come from the format.

**Hack profile.** No `boxes` block exists or is needed. Radical Red needs `gPokemonStorage`, `gSaveBlock1` and `gSaveBlock2`, which FireRed already declares. 0x0203CB44 is a CFRU engine constant and belongs in the decoder.

**`features.boxes`.** No default on for hacks. It stays off by kind, and the Radical Red profile sets it true once the decoder exists and passes a box fixture (spec §7.2, "Hack boxes").

**Open for the build.** What a box Pokémon reports for PP, given that none is stored: max PP from move data and `ppBonuses`, or null.

Only Radical Red was tested. Other CFRU hacks could move boxes.
