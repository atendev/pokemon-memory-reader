---
type: research
blocked_by: []
---

# How does Radical Red store boxed Pokémon in RAM and in the save?

## Question

HITL. [Does Radical Red keep Pokémon plain in RAM](./060-radical-red-plain-pokemon-layout.md) settled the party and left boxes open. [The research](../assets/060-cfru-plain-layout-research.md) says CFRU keeps boxed Pokémon as 58-byte compressed records across 25 boxes, with boxes 1 to 19 at `gPokemonStorage+4` and boxes 20 to 25 elsewhere. That is hand-derived and unchecked. A vanilla-layout scan of the owner's save found no boxed Pokémon, but that scan can't see CFRU's records, so whether the save holds any is unknown.

With the owner's Radical Red 4.1 ROM in mGBA, put at least two Pokémon in different boxes (one in box 1 and one in a box past 19 if the owner can), save, and scan RAM and the save for them. Say what the record size and field order are, where each box lives in RAM and in the save, and what the `cfru` box decoder and the hack profile's `boxes` block have to declare. Also say whether `features.boxes` for a built-in hack can default on. Don't commit ROM or save bytes.

## Answer

Radical Red stores each boxed Pokémon as a plain 58-byte record with no checksum, across 25 boxes of 30. Boxes 1-19 are at `gPokemonStorage+4`, 20-22 at `0x0203CB44`, 23-24 at `gSaveBlock1+0x1F08` and 25 at `gSaveBlock2+0xB0`. Boxes 1, 20, 24 and 25 were seen live on Radical Red 4.1 and matched against the owner's screen recording. The other boxes rest on the CFRU source. Field order, box names, wallpapers and save locations are in [the findings](../assets/061-cfru-box-storage-layout.md).

The layout belongs in the `cfru` box decoder. The hack profile declares no `boxes` block, only the `gPokemonStorage`, `gSaveBlock1` and `gSaveBlock2` addresses that FireRed already declares. `features.boxes` does not default on for a built-in hack. Radical Red sets it true once the decoder exists and passes a box fixture.

**Excluded.** A `boxes` block in the profile (the layout is CFRU's, not one game's), and reusing `gen3Boxes` (14 boxes of 80-byte records).

**Left open.** PP is not stored, so the decoder ticket picks max PP or null. Moves 3 and 4, held item, EVs, PP bonuses, the egg and hidden ability bits and friendship were not checked against a screen. CFRU's ball numbering differs from Gen 3's. No other CFRU hack was tested.

Timing: unavailable (wf-time.py found no transcript for this thread).
