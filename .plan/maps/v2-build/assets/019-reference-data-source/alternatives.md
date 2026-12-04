# Non-pret sources for Gen 1-3 reference data

Ticket 019, sub-question: which non-pret sources could supply Gen 1-3 reference data, under what license, and do they give the in-game spellings and the games' internal IDs?

Status: in progress. Sections are added as each source is checked. Everything below was read on 2026-11-13.

## Repository licenses (GitHub license API)

| Repository | SPDX id | License file | Last push | Archived |
| --- | --- | --- | --- | --- |
| github.com/PokeAPI/pokeapi | BSD-3-Clause | `LICENSE.md` | 2026-11-12 | no |
| github.com/PokeAPI/api-data | BSD-3-Clause | `LICENSE.txt` | 2026-11-12 | no |
| github.com/smogon/pokemon-showdown | MIT | `LICENSE` | 2026-11-10 | no |
| github.com/veekun/pokedex | MIT | `LICENSE` | 2022-07-21 | no |

BSD-3-Clause and MIT are both compatible with GPL-3.0-or-later distribution. Both need the copyright notice and the license text kept, which is what the NOTICE or THIRD-PARTY-NOTICES file would carry.

## 1. PokeAPI (github.com/PokeAPI/pokeapi)

### License

- `LICENSE.md` at the repo root is BSD-3-Clause. Its copyright line reads "Copyright (c) 2013-2023 Paul Hallett and PokeAPI contributors ... Pokemon and Pokemon character names are trademarks of Nintendo."
  Source: https://github.com/PokeAPI/pokeapi/blob/master/LICENSE.md
- The license text does not carve out `data/v2/csv/`, so by its wording the BSD-3-Clause grant covers the CSVs as repository content. The README grep for "licen", "veekun", "copyright" and "nintendo" found only the license badge (README line 9), which links to `LICENSE.md`. The README does not say the data comes from veekun.
  Source: https://github.com/PokeAPI/pokeapi/blob/master/README.md
- Provenance: the CSV schema (`pokemon_species_names`, `move_changelog`, `pokemon_game_indices`, ...) is veekun's pokedex schema. The README and `CONTRIBUTING.md` do not name veekun as the source (greps for "veekun" returned nothing in either file), so the repo itself makes no statement about upstream licensing of the data. See the veekun section for the upstream terms.
- The license names the data only as repository content. It says Pokemon names are Nintendo trademarks. It does not claim to license the underlying game facts, and could not.
- BSD-3-Clause includes a no-endorsement clause. A NOTICE entry must reproduce the copyright line, the three conditions and the warranty disclaimer.

### Data files (data/v2/csv/ at commit 8a92bfa, 2026-11-12)

The directory has 187 CSV files. I downloaded 29 of them to `/tmp/019-pokeapi-csv/` and queried them with awk. Files that matter here:

| Need | File | Columns | What I counted |
| --- | --- | --- | --- |
| Species names | `pokemon_species_names.csv` | pokemon_species_id, local_language_id, name, genus | 1025 species x 12 languages (ids 1,2,3,4,5,6,7,8,9,11,12,14) |
| Move names | `move_names.csv` | move_id, local_language_id, name | 937 moves; ids 1,5,6,7,8,9,14 have all 937, ids 3,4,11,12 have 919 |
| Item names | `item_names.csv` | item_id, local_language_id, name | about 2,220 items in ids 5,6,7,8,9 (en 2,221), 1 and 3,4,11,12 slightly fewer, 14 has 1,664 |
| Ability names | `ability_names.csv` | ability_id, local_language_id, name | 311 in most languages, 374 in en, 3 in cs, 12 in pt-br |
| Languages | `languages.csv` | id, iso639, iso3166, identifier, official, order | 1 ja-hrkt, 2 ja-roma, 3 ko, 4 zh-hant, 5 fr, 6 de, 7 es, 8 it, 9 en, 10 cs, 11 ja, 12 zh-hans, 13 pt-br, 14 es-419 |

The six Gen 3 release languages (ja, en, fr, de, it, es) map to language ids 1 or 11, 9, 5, 6, 8, 7. Korean (3) is also present for all four name tables.

### Era-specific spellings: none

The `*_names` tables have no version, generation or era column. Each entity has one row per language, holding the current official name.

- Species, en: zero all-caps names. Examples: `Nidoran♀`, `Nidoran♂`, `Mr. Mime`, `Porygon2`, `Ho-Oh`, `Porygon-Z`. Farfetch'd is stored as `Farfetch’d` with U+2019 (curly apostrophe).
- Moves, en, current spellings found: `Feint Attack` (move 185, not FAINT ATTACK), `Vise Grip`, `Self-Destruct`, `Soft-Boiled`, `Smokescreen`, `Double-Edge`, `Lock-On`, `Mud-Slap`, `Will-O-Wisp`, `Extreme Speed`, `Ancient Power`, `Bubble Beam`, `Solar Beam`, `Poison Powder`, `Thunder Shock`, `Sonic Boom`, `Dynamic Punch`, `Thunder Punch`.
- Items, en, current spellings found: `Black Glasses` (item 217), `Thunder Stone` (83), `Twisted Spoon`, `Never-Melt Ice`, `Silver Powder`, `Bright Powder`, `Exp. Share`, `Poké Ball`. There is no "Parlyz Heal" string in the en item names (regex search for `Parly` returned nothing). Zero all-caps item names.
- Abilities, en: `Compound Eyes`, `Lightning Rod`, `Thick Fat`, `Early Bird`, `Cloud Nine` and so on, current spellings.
- No 10-character truncation exists anywhere. The names are full length.

PokeAPI therefore cannot supply the byte-exact in-game strings (all-caps, run-together words such as BLACKGLASSES, Gen 1-2 10-character limits). It can supply the modern name as a lookup key and a display name.

`item_flavor_text.csv` (151,697 rows), `move_flavor_text.csv` and `pokemon_species_flavor_text.csv` do carry per-version, per-language in-game description text, including Gen 3 versions. That is Nintendo-authored game text, so treat it as unlicensed for bundling. The v2 reader does not need it.

### Internal IDs

Species, `pokemon_game_indices.csv` (pokemon_id, version_id, game_index; 25,392 rows). Version ids: 1 red, 2 blue, 3 yellow, 4 gold, 5 silver, 6 crystal, 7 ruby, 8 sapphire, 9 emerald, 10 firered, 11 leafgreen.

| Versions | Rows per version | game_index range | Meaning | Checked values |
| --- | --- | --- | --- | --- |
| red, blue, yellow (1-3) | 151 | 1-190 | Gen 1 internal species index | Bulbasaur 153, Pikachu 84, Rhydon 1, Mew 21 |
| gold, silver, crystal (4-6) | 251 | 1-251 | Gen 2 index, equal to National Dex | Chikorita 152 |
| ruby, sapphire, emerald, firered, leafgreen (7-11) | 386 | 1-411 | Gen 3 internal species index | Treecko 277, Jirachi 409, Deoxys 410, Chimecho 411 |

No duplicate indexes inside a version. Colosseum (19) and XD (20) have no rows. Versions are not split by language, so a language-specific internal index would not show up (the Gen 1 to 3 indexes are language-independent as far as I know, not verified here).

Items, `item_game_indices.csv` (item_id, generation_id, game_index): keyed by generation, not version. Rows per generation: gen 1 130, gen 2 207, gen 3 309. Gen 3 indexes run 1-376 with these unmapped ids inside that range: 52-62, 72, 82, 87-92, 99-102, 105, 112-120, 176-178, 226-253, 267, 271, 347-348. Gen 1 runs 1-255 and Gen 2 runs 1-250. Sample values: Master Ball 1/1/1, Poké Ball 4/5/4, Thunder Stone 33/23/96, Black Glasses -/102/206, Never-Melt Ice -/107/212, Twisted Spoon -/96/214 (gen 1/2/3). Because the key is the generation, Gen 3 differences between Ruby/Sapphire/Emerald and FireRed/LeafGreen cannot be expressed.

Moves: there is no `move_game_indices` file, but `moves.csv` ids 1-354 are the Gen 3 move numbers. Checked against pokeemerald `include/constants/moves.h`: 351 of 354 equal by name and number. The other three (136 High Jump Kick, 185 Feint Attack, 265 Smelling Salts) have the same number in pret under the older spellings HI_JUMP_KICK, FAINT_ATTACK and SMELLING_SALT. Moves 1-165 as Gen 1 numbers were not checked against pokered.

Abilities: there is no `ability_game_indices` file. `abilities.csv` ids 1-75 equal the Gen 3 ability numbers (75 of 77 ids checked equal against pokeemerald `include/constants/abilities.h`). Air Lock is 76 in PokeAPI and 77 in the game, because the game keeps an unused slot at 76 (Cacophony), and PokeAPI id 77 is Tangled Feet from Gen 4. A mapping table with that exception is needed.

### Cross-check of PokeAPI indexes against pret

I used pret/pokeemerald (downloaded to `/tmp/019-pret/`) only as a ground-truth oracle to test PokeAPI. No pret text was copied into the findings.

- Species: all 386 `pokemon_game_indices` values for Ruby (version 7) equal pokeemerald's `SPECIES_*` number, matched by normalised name. Ruby, Sapphire, Emerald, FireRed and LeafGreen carry identical values for the samples printed (Treecko 277, Chimecho 411, Jirachi 409, Deoxys 410).
- Items: pokeemerald `include/constants/items.h` is an `enum` with no numeric `#define`s, so I counted enumerator positions. 308 of PokeAPI's 309 Gen 3 `item_game_indices` values equal the pret position. 300 matched by normalised name. 8 differ only in spelling and share the number (X Defense/XDEFEND 76, X Sp. Atk/XSPECIAL 79, Dowsing Machine/ITEMFINDER 261, Oak's Parcel 349, Room 1/2/4/6 Key 281-284). One is a real error. Basement Key is 261 in PokeAPI and 271 in pret, and PokeAPI also gives 261 to Dowsing Machine. The 68 ids that PokeAPI leaves unmapped inside 1-376 are 64 hex-named placeholders (for example `034` at 52), three unused berries (176-178) and id 271 (Basement Key).
- Experience: pret's `src/data/pokemon/experience_tables.h` writes each table as C macros. I evaluated them with integer arithmetic (inline `python3 -I`) and compared all six tables with `experience.csv`. Levels 2 to 100 are identical in all six. Level 1 differs. The ROM tables hold 1 at level 1 for every rate, PokeAPI holds 0. Index 0 (level 0) is 0 in the ROM and absent in PokeAPI.

### Growth rate and experience

- `growth_rates.csv`: 6 rows. 1 slow, 2 medium, 3 fast, 4 medium-slow, 5 slow-then-very-fast, 6 fast-then-very-slow, each with a LaTeX formula. PokeAPI's "medium" is the games' Medium Fast, "slow-then-very-fast" is Erratic and "fast-then-very-slow" is Fluctuating. The ids do not match the ROM enum order, so a mapping table is needed.
- `experience.csv` (growth_rate_id, level, experience): exactly 100 rows (levels 1-100) for each of the 6 rates. Level 1 is 0 for all six. Level 100 totals: slow 1,250,000, medium 1,000,000, fast 800,000, medium-slow 1,059,860, erratic 600,000, fluctuating 1,640,000.
- `pokemon_species.growth_rate_id` links species to a rate.

### Species data

`pokemon_species.csv` columns: id, identifier, generation_id, evolves_from_species_id, evolution_chain_id, color_id, shape_id, habitat_id, gender_rate, capture_rate, base_happiness, is_baby, hatch_counter, has_gender_differences, growth_rate_id, forms_switchable, is_legendary, is_mythical, order, conquest_order. The id is the National Dex number. `gender_rate` is in eighths female with -1 for genderless. For species 1-386 the values seen are -1 (37 species), 0 (10), 1 (46), 2 (14), 4 (253), 6 (15) and 8 (11). The games store a threshold byte instead, so a mapping from eighths to bytes is needed. These values are current (Gen 9), not Gen 3 snapshots.

- Types: `pokemon_types.csv` holds current types. `pokemon_types_past.csv` (pokemon_id, generation_id, type_id, slot, 36 rows) holds the earlier type set, where generation_id is the last generation the set applied to (Magnemite 81: Electric only through Gen 1; Clefairy 35: Normal through Gen 5). 34 of the 36 rows have generation_id 3 or higher, so they alter Gen 3 types.
- Abilities: `pokemon_abilities.csv` holds current slots, including hidden. `pokemon_abilities_past.csv` (pokemon_id, generation_id, ability_id, is_hidden, slot) works the same way. It has 89 rows for generation 3 (for example species 16, 17, 18 and 29 had an empty slot 2 through Gen 3) and 420 for generation 4. Gen 3 ability slots can be rebuilt as the current slots overridden by the lowest past generation that is 3 or higher.
- The 7th-gen-and-later features (hidden abilities, Fairy type) mean a rebuild is required for Gen 1-3. A direct read of the current files gives wrong answers for those species.

### Move data per generation

- `moves.csv` (id, identifier, generation_id, type_id, power, pp, accuracy, priority, target_id, damage_class_id, effect_id, effect_chance, ...) holds current values.
- `move_changelog.csv` (move_id, changed_in_version_group_id, type_id, power, pp, accuracy, priority, target_id, effect_id, effect_chance; 198 rows) holds the values before each change. Example: move 2 (Karate Chop), changed in version group 3 (gold-silver), type 1 (Normal). So a Gen 3 value is the current value, with the changelog applied backwards for every change in a version group that comes after the Gen 3 group. Version groups: 1 red-blue, 2 yellow, 3 gold-silver, 4 crystal, 5 ruby-sapphire, 6 emerald, 7 firered-leafgreen, 8 diamond-pearl, 9 platinum, 10 heartgold-soulsilver, 11 black-white, 12 colosseum, 13 xd. The `order` column differs from id for Colosseum and XD (orders 9 and 10).
- Rows by changed_in_version_group_id: 3 (20 rows), 5 (2), 8 (19), 9 (1), 11 (40), 15 (83), 17 (11), 19 (5), 20 (16), 25 (1). Of the 198 rows, 8 set a type, 115 a power, 43 a pp, 47 an accuracy (non-empty counts). Groups 3 and 5 are at or before Gen 3, so they only change Gen 1 and Gen 2 values. Groups 8 and later change what a Gen 3 value looks like compared with `moves.csv`. Example: move 14 (Swords Dance) has pp 30 in the changelog row for group 15.

### Type indexes and veekun provenance

- `type_game_indices.csv` (type_id, generation_id, game_index) exists. For generation 3 it gives the in-game type byte: normal 0, fighting 1, flying 2, poison 3, ground 4, rock 5, bug 6, ghost 7, steel 8, unknown ("???", id 10001) 9, fire 10, water 11, grass 12, electric 13, psychic 14, ice 15, dragon 16, dark 17.
- PokeAPI's own code names veekun as the origin of the CSVs. `Makefile` has `veekun_pokedex_repository = ../pokedex`. A comment in `pokemon_v2/models.py` says "the way it was handled in the veekun data set". `openapi.yml` links a veekun issue. Found with the GitHub code search API (4 files). Neither the license nor the README states it.
  Sources: https://github.com/PokeAPI/pokeapi/blob/master/Makefile, https://github.com/PokeAPI/pokeapi/blob/master/pokemon_v2/models.py

## 2. Pokemon Showdown (github.com/smogon/pokemon-showdown)

### License

`LICENSE` is the MIT License, "Copyright (c) 2011-2026 Guangcong Luo and other contributors". README line 75 says the server is distributed under the MIT License, and the data files sit in the server repository under `data/`. MIT is compatible with GPL-3.0-or-later, and a NOTICE entry needs the copyright line and the MIT text. As with PokeAPI, the license cannot reach Nintendo's names or numbers.
Sources: https://github.com/smogon/pokemon-showdown/blob/master/LICENSE and README.md

### Layout

`data/` holds TypeScript object literals, not CSV or JSON. Files: `abilities.ts`, `items.ts`, `moves.ts`, `pokedex.ts`, `formats-data.ts`, `learnsets.ts`, `typechart.ts`, `natures.ts`, `aliases.ts`, `text/`. Entry counts (top-level keys): items 587, moves 953, pokedex 1518, abilities 321. Per-generation overrides live in `data/mods/<name>/`, including `gen1`, `gen1jpn`, `gen1stadium`, `gen2`, `gen2stadium2`, `gen3`, `gen3rs`, `gen3frlg`, `gen3colosseum` and later ones.

### Internal IDs

- Species `num` is the National Dex number (Bulbasaur 1, Magnemite 81). There is no Gen 1 or Gen 3 internal species index.
- Move `num` is the move number, and it matches the Gen 3 numbering in the samples I read (Feint Attack 185, Smelling Salts 265, High Jump Kick 136).
- Item `num` is not a Gen 1-3 id. Black Glasses is 240 (game ids are 102 in Gen 2 and 206 in Gen 3). Thunder Stone is 83 (Gen 3 id is 96). Master Ball is 1 in every scheme. The numbers follow a later-generation scheme.

### Spelling era

Current names only, in mixed case: "Feint Attack", "Smelling Salts", "High Jump Kick", "Black Glasses", "Thunder Stone". No all-caps or truncated names.

### Per-generation data

- No growth-rate or experience data. The only hits for "growth" or "experience" in `pokedex.ts` are Tangrowth lines.
- `data/mods/gen3/scripts.ts` sets `inherit: 'gen4'`. The gen3 mod has `abilities.ts`, `conditions.ts`, `formats-data.ts`, `items.ts`, `moves.ts`, `rulesets.ts` and `scripts.ts`, and no `pokedex.ts`. Its `moves.ts` has 6 `pp:` overrides on entries marked `inherit: true`. A Gen 3 value therefore means walking gen3, gen4, gen5 and so on to the base file, which needs Showdown's own loader or a re-implementation of its inheritance rules.
- `data/mods/gen1/pokedex.ts` overrides types and base stats (Magnemite is Electric only). `data/mods/gen2/pokedex.ts` only lists Unown formes. I found no `pidgey` entry in the gen4 or gen5 pokedex mods, so I could not find Gen 3 ability slots there (PokeAPI has them in `pokemon_abilities_past.csv`).
- Species have `genderRatio` as fractions (Bulbasaur `{ M: 0.875, F: 0.125 }`) and `abilities` as `{ 0, 1, H }` with the current slots.

Verdict for this project: usable for names as lookup keys and for move numbers, but it has no species or item internal ids, no growth rates and no flattened Gen 3 snapshot.

## 3. veekun/pokedex (github.com/veekun/pokedex)

### License

- Code: MIT, "Copyright © 2009 Alex Munroe (Eevee)" (`LICENSE`, GitHub reports SPDX MIT).
- Data: no separate license. README "License and Copyright" says the software is MIT. It then says the repository includes data extracted from the games, "the intellectual property of Nintendo, Creatures, inc., and GAME FREAK, inc.", that the author "believes that the use of this intellectual property for a fan reference is covered by fair use", and that "any use of this library and its included data is at your own legal risk". So the CSVs rest on the author's fair-use belief plus the MIT file, with no grant from the rights holders. A bundled copy should not be described as licensed by anyone for the game facts themselves.
  Source: https://github.com/veekun/pokedex/blob/master/README.md

### Maintenance

- README "Current status": "The project is not _dead_, but it is _languishing_", maintained by its creator and a couple of contributors.
- Latest commit on the default branch: 2021-06-22 ("Giratina-origin did exist in gen7"). GitHub `pushed_at` is 2022-07-21, which is probably another branch. Not archived. 145 open issues and pull requests. About 5 years without a default-branch commit as of 2026-11-13.
- PokeAPI was pushed on 2026-11-12 and covers Gen 9.

### Data

- `pokedex/data/csv/` has 173 CSV files with the same schema PokeAPI uses: `pokemon_game_indices.csv`, `item_game_indices.csv`, `type_game_indices.csv`, `move_changelog.csv`, `growth_rates.csv`, `experience.csv`, `*_names.csv`, `versions.csv`, `version_groups.csv`. I found no `pokemon_types_past.csv` or `pokemon_abilities_past.csv` in its listing, so Gen 3 types and ability slots cannot be rebuilt from veekun alone.
- Spot checks of the downloaded CSVs: en names are current (Paralyze Heal, Thunder Stone, Black Glasses, Feint Attack). `pokemon_game_indices.csv` has the same per-version row counts as PokeAPI for versions 1-11 (151, 151, 151, 251 x 3, 386 x 5), and Ruby gives Treecko 277 and Chimecho 411.
- veekun is a strict subset in practice. PokeAPI carries the same Gen 1-3 data and more.
