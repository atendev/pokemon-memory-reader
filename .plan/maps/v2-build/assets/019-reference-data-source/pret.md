# pret repos: reference data and ROM SHA-1 sources

Sub-question: what each pret repo in scope provides on its default branch for reference data (names, base data, charmaps, experience) and for ROM SHA-1 identification.

Method: `gh api` against github.com/pret/*, read on 2026-11-13. No clones, no ROM downloads or builds. Only paths, symbol names and facts are recorded here; no pret source lines are pasted (license rule). SHA-1 hex values are facts and are quoted.

## 0. Provenance (default branch and head commit read)

All seven repos use default branch `master`. Every path below is relative to the repo root at these commits.

| Repo | Default branch | Head commit SHA read | Commit date |
| --- | --- | --- | --- |
| pret/pokered | master | a7b6c19e3b5c2d169abeacfe0e28047993872342 | 2026-11-12 |
| pret/pokeyellow | master | b452f2ab07185075140061c5084ab866d5e4a794 | 2026-11-01 |
| pret/pokegold | master | f2cde36f49b994c143bfd18582182302fdc76492 | 2026-10-30 |
| pret/pokecrystal | master | 3c813b0b4d82b39bf62185aceffb76fd6026c70b | 2026-10-30 |
| pret/pokeruby | master | 5784633ce4ef7ade1a7f2d2d0c288e3d5e6cdd7f | 2026-09-29 |
| pret/pokeemerald | master | 731ad5bfd6e6f265508d0efcca0ba42f9dcf5881 | 2026-10-01 |
| pret/pokefirered | master | ce6406d8c2eaf46d543c8a2606de0c3cb1951982 | 2026-10-20 |

Source: `gh api repos/pret/<repo>` (default_branch) and `gh api repos/pret/<repo>/commits/master` (sha, committer date). Recursive tree listings (`git/trees/master?recursive=1`) were not truncated for any repo.

## 1. LICENSE files (item 4)

None of the seven repos has a LICENSE, LICENSE.md, COPYING or similar file at its root. Root file lists, checked from the recursive tree of each repo at the commits above:

- pokered root files: .gitattributes, .gitignore, .rgbds-version, INSTALL.md, Makefile, README.md, roms.sha1 (plus source directories).
- pokeyellow: same set as pokered.
- pokegold: same set (no README extras).
- pokecrystal: same set plus FAQ.md and STYLE.md.
- pokeruby: .clang-format, CONTRIBUTING.md, INSTALL.md, Makefile, README.md, charmap.txt, 14 `*.sha1` files, build scripts. No license file.
- pokeemerald: INSTALL.md, Makefile, README.md, charmap.txt, rom.sha1. No license file.
- pokefirered: INSTALL.md, Makefile, README.md, charmap.txt, 6 `*.sha1` files. No license file.

GitHub's repo metadata shows no detected license (no `license.spdx_id`) for any of the seven. A name search of every recursive tree (licence, license, copying, unlicense, notice) found no license-like file anywhere in pokered, pokeyellow, pokegold or pokecrystal. pokeruby, pokeemerald and pokefirered each carry vendored tool licenses only: `tools/bin2c/LICENSE`, `tools/gbafix/COPYING`, `tools/gbagfx/LICENSE`, `tools/mid2agb/LICENSE`, `tools/preproc/LICENSE`. Those cover the tools, not the game data. None of the seven READMEs mentions a license. Consequence for this project: the repos carry no stated license for their game data, so the dev-time extraction must stay facts-only (names, numbers, addresses) with provenance, as the license rule already says. Nothing from pret source should be copied in verbatim.

## 2. SHA-1 files (item 2)

Format: Gen 1 and Gen 2 repos keep one `roms.sha1` at the root with lines `<sha1> *<build file>` (sha1sum binary-mode marker). pokeemerald keeps one `rom.sha1`. pokeruby and pokefirered keep one `<target>.sha1` file per build target, each with one line `<sha1>  <build file>`. READMEs repeat the base hashes. The READMEs name pokered/pokeyellow/pokegold/pokecrystal ROMs by No-Intro style names with "(UE)" meaning US and Europe English; pokeemerald and pokefirered READMEs link the matching No-Intro Datomatic records.

Files read: pret/pokered:roms.sha1, pret/pokeyellow:roms.sha1, pret/pokegold:roms.sha1, pret/pokecrystal:roms.sha1, pret/pokeemerald:rom.sha1, pret/pokefirered:*.sha1, pret/pokeruby:*.sha1, plus each README.md (commits in section 0).

### Primary revisions asked for

| Game | pret build target | SHA-1 | File |
| --- | --- | --- | --- |
| Red (UE), the only English Red build | pokered | ea9bcae617fdf159b045185467ae58b2e4a48b9a | pokered:roms.sha1 |
| Crystal (UE) V1.1 | pokecrystal11 | f2f52230b536214ef7c9924f483392993e226cfb | pokecrystal:roms.sha1 |
| Emerald (US/EU, only build) | pokeemerald | f3ae088181bf583e55daf962a92bb46f4f1d07b7 | pokeemerald:rom.sha1 |
| FireRed US 1.0 | pokefirered | 41cb23d8dccc8ebd7c649cd8fbb58eeace6e2fdc | pokefirered:firered.sha1 |
| Ruby US 1.0 | pokeruby | f28b6ffc97847e94a6c21a63cacf633ee5c8df1e | pokeruby:ruby.sha1 |

Note on "Red US 1.0": the pokered repo and README label the ROM only as "Red (UE)". They carry no revision number for English Red.

### Gen 1 (pokered, pokeyellow): retail builds

| Build target | SHA-1 | Note |
| --- | --- | --- |
| pokered (Red UE) | ea9bcae617fdf159b045185467ae58b2e4a48b9a | README: "Pokemon Red (UE) [S][!]" |
| pokeblue (Blue UE) | d7037c83e1ae5b39bde3c30787637ba1d4c48ce2 | README: "Pokemon Blue (UE) [S][!]" |
| pokeyellow (Yellow UE) | cc7d03262ebfaf2f06772c1a480c7d9d5f4a38e1 | README: "Pokemon Yellow (UE) [C][!]" |

Non-retail lines also in these files (do NOT use for `identify.sha1`):
- pokeblue_debug 5b1456177671b79b263c614ea0e7cc9ac542e9c4 (README calls it BLUEMONS.GB debug build)
- pokeyellow_debug d44e96eddfbdad633cbe4e6e64915e9e198974b0 (YELLMONS.GB debug build)
- pokered.patch 0fb5f743696adfe1dbb2e062111f08f9bc5a293a, pokeblue.patch ed4be94dc29c64271942c87f2157bca9ca1019c7, pokeyellow.patch f3346a5559d52c296b8feab0cdbbfb0e250ac161. These are hashes of patch files (README names them as dmgapae0.e69, dmgapee0.e68, Dmgapse0.h08 patches), not ROM images. The repos have a `vc` directory, which is where the Virtual Console patch tooling lives.

### Gen 2 (pokegold, pokecrystal): retail builds

| Build target | SHA-1 | Note |
| --- | --- | --- |
| pokegold (Gold UE) | d8b8a3600a465308c9953dfa04f0081c05bdcb94 | README: "Gold Version (UE) [C][!]" |
| pokesilver (Silver UE) | 49b163f7e57702bc939d642a18f591de55d92dae | README: "Silver Version (UE) [C][!]" |
| pokecrystal (Crystal UE V1.0) | f4cd194bdee0d04ca4eac29e09b8e4e9d818c133 | README: "(UE) (V1.0)" |
| pokecrystal11 (Crystal UE V1.1) | f2f52230b536214ef7c9924f483392993e226cfb | README: "(UE) (V1.1)" |
| pokecrystal_au (Crystal Australia) | a0fc810f1d4e124434f7be2c989ab5b5892ddf36 | README: "(A)", the Australian release |

Non-retail lines (do NOT use for `identify.sha1`):
- pokegold_debug 53783c57378122805c5b4859d19e1a224f02a1ed, pokesilver_debug 4c2fafebdbc7551f4cd3f348bdd17e420b93b6e7 (README: mons2_gld_ps3_debug.bin, mons2_slv_ps3_debug.bin)
- pokecrystal_debug c60d57a24bbe8ecf7cba54ab3f90669f97bd330d, pokecrystal11_debug 391ae86b1d5a26db712ffe6c28bbf2a1f804c3c4 (CRYSTAL_ps3 debug builds)
- Patch-file hashes: pokegold.patch b8253b915ade89c784c71adfdb11cf60bc1f7b59, pokesilver.patch a38c0dec807e8a9e3626a0ec0fdf96bfb795ef3a, pokecrystal11.patch a25517f60ca0e887d39ec698aa56a0040532a4b3

### Gen 3 (pokeruby, pokeemerald, pokefirered): retail builds

| Build target | SHA-1 | File |
| --- | --- | --- |
| pokeruby (Ruby US 1.0) | f28b6ffc97847e94a6c21a63cacf633ee5c8df1e | pokeruby:ruby.sha1 |
| pokeruby_rev1 (Ruby US 1.1) | 610b96a9c9a7d03d2bafb655e7560ccff1a6d894 | ruby_rev1.sha1 |
| pokeruby_rev2 (Ruby US 1.2) | 5b64eacf892920518db4ec664e62a086dd5f5bc8 | ruby_rev2.sha1 |
| pokesapphire (Sapphire US 1.0) | 3ccbbd45f8553c36463f13b938e833f652b793e4 | sapphire.sha1 |
| pokesapphire_rev1 | 4722efb8cd45772ca32555b98fd3b9719f8e60a9 | sapphire_rev1.sha1 |
| pokesapphire_rev2 | 89b45fb172e6b55d51fc0e61989775187f6fe63c | sapphire_rev2.sha1 |
| pokeruby_de (Ruby German 1.0) | 1c2a53332382e14dab8815e3a6dd81ad89534050 | ruby_de.sha1 |
| pokeruby_de_rev1 (Ruby German 1.1) | 424740be1fc67a5ddb954794443646e6aeee2c1b | ruby_de_rev1.sha1 |
| pokesapphire_de | fa0bd1abe04fea17016f585454d0f1392f342a21 | sapphire_de.sha1 |
| pokesapphire_de_rev1 | 7e6e034f9cdca6d2c4a270fdb50a94def5883d17 | sapphire_de_rev1.sha1 |
| pokeemerald (Emerald US/EU) | f3ae088181bf583e55daf962a92bb46f4f1d07b7 | pokeemerald:rom.sha1 |
| pokefirered (FireRed US 1.0) | 41cb23d8dccc8ebd7c649cd8fbb58eeace6e2fdc | pokefirered:firered.sha1 |
| pokefirered_rev1 (FireRed US 1.1) | dd5945db9b930750cb39d00c84da8571feebf417 | firered_rev1.sha1 |
| pokeleafgreen (LeafGreen US 1.0) | 574fa542ffebb14be69902d1d36f1ec0a4afd71e | leafgreen.sha1 |
| pokeleafgreen_rev1 (LeafGreen US 1.1) | 7862c67bdecbe21d1d69ce082ce34327e1c6ed5e | leafgreen_rev1.sha1 |
| pokefirered_switch | baa452d0b24629dd7782cfc07a8984085dde1311 | firered_switch.sha1 |
| pokeleafgreen_switch | 62b9fc77549dbc67032eb6cbd0ea6ad3b825690f | leafgreen_switch.sha1 |

The "US 1.1/1.2" and "German 1.0/1.1" labels in the Ruby/Sapphire rows are inferred from the `_rev1`, `_rev2` and `_de` suffixes; the sha1 files themselves only carry the build file name. The pokefirered README says it decompiles English FireRed and LeafGreen, and its README links a No-Intro record for each (so rev1 is the V1.1 retail revision). The `_switch` targets build with `GAME_REVISION=10` (pokefirered Makefile; `_rev1` uses 1). From the target name they are the Nintendo Switch Online re-release images, not original cartridge dumps (the README links No-Intro records n=x550 and n=x551 for them); whether the project wants them in `identify.sha1` is a project decision.

Non-retail lines (do NOT use for `identify.sha1`): pokeruby_debug 1d03a9128288a7076f6b4517e7602b29f76218a1, pokeruby_de_debug ca5e3d415c4b47353a73a616878ba833f3648b7a, pokesapphire_debug e96e268b802aaa3e9215afeada21a2498dd2a9c5, pokesapphire_de_debug 261bec8dbd7159790cd5126bd47df5b5cef61ac1. These are the debug-build matches.

pokeruby README is stale: it lists only pokeruby.gba and pokesapphire.gba and still has a Travis badge, while the root holds 14 sha1 files. See section 3 for what the Makefile builds.

## 3. Non-English revisions and other pret repos (item 3)

Org repo list (`gh api orgs/pret/repos --paginate --jq '.[].name'`, 30 repos): pokecrystal, pokered, pokemon-reverse-engineering-tools, poketcg, pokestadium, pokepinball, pokeyellow, pokegold, pokepuzzle, pokeemerald, agbcc, pokeruby, pmd-red, pokefirered, pokegold-spaceworld, pokepinballrs, pokeemerald-jp, poketcg2, pokediamond, pokerevo, pokeheartgold, ds_disassembly_tools, berry-fix, pret.github.io, pokeplatinum, pmd-sky, colosseum-mb, gb-asm-tools, pokestadiumgs, dsbuild.

Relevant to this project's Gen 1-3 scope: pokeemerald-jp (Japanese Emerald), pokegold-spaceworld (the 1997 Gold/Silver Space World demo, a prerelease, not a retail game), pokestadiumgs (Pokemon Stadium Gold/Silver for N64, a console game outside the cartridge-save scope). The rest are other generations or other games (Gen 4 pokediamond, pokeheartgold, pokeplatinum; pokepinball, pokepuzzle, poketcg; pokestadium; colosseum-mb; pmd-red and pmd-sky). There is no pret repo for Japanese Red/Green/Blue/Yellow, Japanese Gold/Silver/Crystal, Japanese Ruby/Sapphire/FireRed/LeafGreen, or for French, Italian, Spanish releases.

### 3b. What each repo's Makefile builds (revision and language)

Sources: `Makefile` in each repo at the section 0 commits, plus the `*.sha1` files.

- pokered: Red and Blue, English (UE) only. Extra targets: a Blue debug build and `red_vc` / `blue_vc` Virtual Console patch targets (output `pokered.patch`, `pokeblue.patch`). No other language.
- pokeyellow: Yellow (UE) only, plus a debug build and a VC patch. No other language.
- pokegold: Gold and Silver (UE), plus debug builds and VC patches. No other language.
- pokecrystal: `all` lists pokecrystal.gbc, pokecrystal11.gbc, pokecrystal_au.gbc, pokecrystal_debug.gbc, pokecrystal11_debug.gbc, plus the `crystal11_vc` patch target. So it builds US V1.0, US V1.1 and the Australian release (`_au`, README tag "(A)"). No Japanese build.
- pokeruby: `ALL_BUILDS` has 14 names: ruby, ruby_debug, ruby_rev1, ruby_rev2, sapphire, sapphire_debug, sapphire_rev1, sapphire_rev2, ruby_de, ruby_de_debug, ruby_de_rev1, sapphire_de, sapphire_de_debug, sapphire_de_rev1. The `_de` targets set `GAME_LANGUAGE=GERMAN`. `_rev1` / `_rev2` set `GAME_REVISION=1` / `2`, which the Makefile passes to gbafix as the header version byte (so rev1 and rev2 are the V1.1 and V1.2 retail revisions). German has rev0 and rev1 only. `*_modern` variants use a modern compiler and cannot match the sha1 files. The README is stale (lists only ruby and sapphire).
- pokeemerald (master): one English ROM (`rom.sha1` has one line); Makefile targets `all`, `modern`, `compare`. No revision or language variants on master. A non-default branch `multi-language` adds French, Italian and Spanish (see below).
- pokefirered: README says it decompiles English FireRed and LeafGreen. Makefile targets: firered, firered_rev1 (`GAME_REVISION=1`), firered_switch (`GAME_REVISION=10`) and the same three for leafgreen, plus `compare_*` and `modern` targets. Six sha1 files.
- Japanese or other languages in these seven repos on their default branches: none, except German Ruby and Sapphire (pokeruby) and Australian Crystal (pokecrystal; English text). Branch lists (`gh api repos/pret/<repo>/branches`): every repo has `master` and a `symbols` branch (symbol files, per the READMEs' Symbols links); pokecrystal also has `kanzure/fix-buena-password`; pokeemerald also has `multi-language`.

Other-language disassemblies hosted in the pret org (from the org repo list and each README):
- pret/pokeemerald-jp: "Decompilation of Pokemon Emerald (JP)" in the org description; its README says "disassembly of the Japanese version". Builds `pokeemerald_jp.gba`, `sha1: d7cf8f156ba9c455d164e1ea780a6bf1945465c2` (file `rom_jp.sha1`). Needs the user's own `baserom_jp.gba`. The root has `asm`, `constants`, `data`, `tools`, funcmap files and linker script, with no `src` or `include` directory, so it is an assembly-level project with far less structured data than pret/pokeemerald. Not read further (outside the seven-repo scope).
- No pret repo for Japanese Red/Green/Blue/Yellow, Japanese Gold/Silver/Crystal, Japanese or international Ruby/Sapphire/FireRed/LeafGreen, or French, Italian, Spanish releases of any Gen 1-3 game.
- pokeemerald branch `multi-language` (not the default branch): head commit 8baea56025e07db971b68f88aa85370f7432383e, 2026-06-09, "Support for French, Italian and Spanish (#2165)". Its README lists English plus French `pokeemerald_fr.gba` sha1 ca666651374d89ca439007bed54d839eb7bd14d0, Italian `pokeemerald_it.gba` sha1 1692db322400c3141c5de2db38469913ceb1f4d4 and Spanish `pokeemerald_es.gba` sha1 fe1558a3dcb0360ab558969e09b690888b846dd9, each with a No-Intro link. Its Makefile has `LANGUAGE ?= ENGLISH` with FRENCH, ITALIAN and SPANISH branches, and its root has `rom.sha1`, `rom_fr.sha1`, `rom_it.sha1`, `rom_es.sha1` (the file `rom_es.sha1` stores its hash in uppercase, so compare hex case-insensitively). PR #2165 was merged into `multi-language` (head branch `pret_europe`), not into master. The GitHub compare of master...multi-language reports "diverged", 151 commits ahead and 201 behind, as read on 2026-11-13. No German or Japanese Emerald on it. Only the branch README, Makefile and sha1 files were read.
- Not retail cartridge games for this project: pret/pokegold-spaceworld (1997 Space World demo of Gold/Silver) and pret/pokestadiumgs ("Decompilation of Pokemon Stadium 2 (US)", an N64 game).

## 4. Gen 1 and Gen 2 data files (item 1)

All formats are RGBDS assembly with project macros (`dname`, `li`, `db`, `dw`, `table_width`, `const`). Paths are the same in pokered and pokeyellow, and the same in pokegold and pokecrystal, for every file named here. The only differences in the filtered `data/{pokemon,moves,items,types}`, `constants` and `engine/pokemon` listings are extras (pokeyellow has `data/pokemon/debug_ignore_lv1.asm` and no `mew.asm` or `title_mons.asm`; Gold/Silver have per-version dex-entry files). Values can still differ per game, so a script should read each repo.

### pokered and pokeyellow (Gen 1)

| Data | Path | Format and notes |
| --- | --- | --- |
| Species names | `data/pokemon/names.asm` | Table `MonsterNames`, one `dname "NAME"` per internal species index. Internal index 1 is RHYDON, not BULBASAUR. 190 entries: 151 species plus 39 `MISSINGNO.` placeholder slots. |
| Internal species index constants | `constants/pokemon_constants.asm` | `const_def` list; `const NAME ; $hex`; index 0 is NO_MON; RHYDON is $01. Header comment says these index MonsterNames, PokedexOrder and the other tables. |
| Move names | `data/moves/names.asm` | List `MoveNames`, one `li "NAME"` per move id (order of `constants/move_constants.asm`). |
| Item names | `data/items/names.asm` | List `ItemNames`, one `li "NAME"` per item id (order of `constants/item_constants.asm`). pokered has 97 entries; the list ends with lift-floor labels such as "11F" and "B4F" and contains no TM or HM entries. |
| Type names | `data/types/names.asm` | Pointer table `TypeNames` (dw to local labels); ids in `constants/type_constants.asm`. |
| Ability names | none | Abilities do not exist in Gen 1. |
| Species base data | `data/pokemon/base_stats/<species>.asm` (151 files), included by `data/pokemon/base_stats.asm` | Per species: Pokedex id as a `DEX_*` constant, five base stats (hp, atk, def, spd, spc), two types, catch rate, base exp, sprite dimensions and pic pointers, four level-1 moves, growth-rate constant `GROWTH_*`, TM/HM learnset. No gender ratio and no ability slots (neither exists in Gen 1). |
| Move data | `data/moves/moves.asm` | Macro `move` with fields animation (same as move id), effect, power, type, accuracy percent, pp (asserted at most 40). |
| Internal index to National Dex | `data/pokemon/dex_order.asm` | Table `PokedexOrder`, one `db DEX_*` per internal index, in internal order; the 39 placeholder slots hold 0. Dex constants in `constants/pokedex_constants.asm` (`const_def 1`, `DEX_BULBASAUR` = 1). Each base-stats file also carries its own `DEX_*` id. |
| Charmap | `constants/charmap.asm` | 386 lines of RGBDS `charmap "<glyph>", $byte`. Samples: "A" is $80, "a" is $a0, "0" is $f6, string terminator "@" is $50, `<NULL>` is $00. English table only. |
| Growth rate and experience | `data/growth_rates.asm` and `engine/pokemon/experience.asm` | Coefficient table plus routine, no lookup table. See section 6. Growth constants in `constants/pokemon_data_constants.asm`. |

### pokegold and pokecrystal (Gen 2)

| Data | Path | Format and notes |
| --- | --- | --- |
| Species names | `data/pokemon/names.asm` | Table `PokemonNames`, `dname "NAME"` per species index, in National Dex order (BULBASAUR first). 256 entries: 251 species, then `?????` at $FC, `EGG` at $FD, three more `?????` to $100. |
| Species index constants | `constants/pokemon_constants.asm` | `const NAME ; hex` comments show BULBASAUR 01, IVYSAUR 02, EXEGGCUTE 66 and CELEBI fb (251); `NUM_POKEMON` is 251; EGG is $fd. Gen 2 species index equals the National Dex number for 1 to 251 (spot check: EXEGGCUTE is $66 = 102). |
| Gen 1 index to Gen 2 species | `data/pokemon/gen1_order.asm` | Table `Pokered_MonIndices`, 256 `db SPECIES` entries indexed by the Gen 1 internal index (starts RHYDON, KANGASKHAN, NIDORAN_M, ...). Used by `engine/link/time_capsule_2.asm` (the Time Capsule conversion; the symbol appears in that file, in `gen1_order.asm` and in `constants/pokemon_constants.asm` per a code search). This is a second source for the Gen 1 internal-index to Dex mapping, in pokegold and pokecrystal. |
| Move names | `data/moves/names.asm` | List `MoveNames`, `li "NAME"` per move id (`constants/move_constants.asm`). |
| Item names | `data/items/names.asm` | List `ItemNames`, `li "NAME"` per item id (`constants/item_constants.asm`). Item attributes (price, pocket, etc.) are in `data/items/attributes.asm`. |
| Type names | `data/types/names.asm`; ids in `constants/type_constants.asm` | Pointer table. |
| Ability names | none | Abilities do not exist in Gen 2. |
| Species base data | `data/pokemon/base_stats/<species>.asm` (251 files), included by `data/pokemon/base_stats.asm` | Per species: species constant and Dex number comment, six base stats (hp, atk, def, spd, sat, sdf), two types, catch rate, base exp, two held items, gender ratio constant `GENDER_*` (for example `GENDER_F12_5`), step cycles to hatch, growth-rate constant `GROWTH_*`, two egg groups, TM/HM learnset. |
| Move data | `data/moves/moves.asm` | Table `Moves`; macro `move` with animation, effect, power, type, accuracy percent, pp (at most 40), effect chance percent. |
| Charmap | `constants/charmap.asm` | RGBDS `charmap` lines. Samples: `<NULL>` $00, "@" $50 terminator, "A" $80, "a" $a0, "0" $f6. Same byte layout as Gen 1 for these glyphs. |
| Growth rate and experience | `data/growth_rates.asm` and `engine/pokemon/experience.asm` | Same coefficient table as Gen 1, routines `CalcLevel` and `CalcExpAtLevel`. See section 6. |

### Gen 1 and Gen 2 type ids and text encoding

- Type ids, `constants/type_constants.asm` (pokered, pokecrystal read): Gen 1 uses NORMAL 0, FIGHTING 1, FLYING 2, POISON 3, GROUND 4, ROCK 5, BIRD 6 (unused placeholder), BUG 7, GHOST 8, then FIRE 20, WATER 21, GRASS 22, ELECTRIC 23, PSYCHIC_TYPE 24, ICE 25, DRAGON 26 (ids 9 to 19 unused). Gen 2 keeps the same ids, adds STEEL 9, a `CURSE_TYPE` at 19, and DARK 27. The files mark a PHYSICAL and a SPECIAL boundary in the id range.
- Name strings in Gen 1 and Gen 2 sources contain UTF-8 glyphs that the charmap maps to game bytes (for example the male sign in the Nidoran name and the accented e in the Poke Ball item name), so a script that reads names must keep those characters and map them through the charmap only when it needs bytes.

## 5. Gen 3 data files (item 1)

Gen 3 data is C (designated initializers with `_("...")` strings, `#define` constants) plus a few assembly `.inc` files in pokeruby. pokeemerald and pokefirered are laid out almost identically. Numeric ids (species, move, item, ability, type, growth rate, egg group) are not written next to the names: the name tables are indexed by constant names (`[SPECIES_X]`, `[MOVE_X]`, `[ABILITY_X]`), so a script resolves each constant through the `#define` lists in `include/constants/` (species.h, moves.h, items.h, abilities.h, pokemon.h; all five exist in pokeruby, pokeemerald and pokefirered). Type ids are `TYPE_*` defines in `include/constants/pokemon.h` (checked in pokeemerald: TYPE_NORMAL 0, FIGHTING 1, MYSTERY 9, DARK 17, `NUMBER_OF_MON_TYPES` 18; gender constants MON_MALE 0x00, MON_FEMALE 0xFE, MON_GENDERLESS 0xFF).

### pokeemerald

| Data | Path | Format and notes |
| --- | --- | --- |
| Species names | `src/data/text/species_names.h` | `gSpeciesNames`, one `[SPECIES_X] = _("NAME")` per species id, starting at SPECIES_NONE ("??????????"). |
| Move names | `src/data/text/move_names.h` | `gMoveNames`, `[MOVE_X] = _("NAME")`, starting at MOVE_NONE ("-"). |
| Item names | `src/data/items.h` | `gItems[]`, one struct per item (4540 lines): `.name = _("...")`, `.itemId`, `.price`, `.description`, `.pocket`, `.type`, field and battle use function fields. Names are inline with item data. |
| Ability names | `src/data/text/abilities.h` | `gAbilityNames` (line 80), `[ABILITY_X] = _("NAME")`, starting at ABILITY_NONE ("-------"). Description strings (`s<Name>Description`) sit above it in the same file. |
| Species base data | `src/data/pokemon/species_info.h` (11,668 lines) | `gSpeciesInfo[]`, one designated-initializer block per species: `.baseHP .baseAttack .baseDefense .baseSpeed .baseSpAttack .baseSpDefense`, `.types = {a, b}`, `.catchRate`, `.expYield`, `.evYield_*`, `.itemCommon`, `.itemRare`, `.genderRatio`, `.eggCycles`, `.friendship`, `.growthRate = GROWTH_*`, `.eggGroups = {a, b}`, `.abilities = {a, b}` (second slot may be ABILITY_NONE), `.safariZoneFleeRate`, `.bodyColor`, `.noFlip`. `.genderRatio` uses macro `PERCENT_FEMALE(p)` = min(254, p*255/100) or constants MON_MALE, MON_FEMALE, MON_GENDERLESS (255). |
| Move data | `src/data/battle_moves.h` | `gBattleMoves[MOVES_COUNT]`, per move: `.effect .power .type .accuracy .pp .secondaryEffectChance .target .priority .flags`. |
| Internal species id to National Dex | `src/pokemon.c` tables `sSpeciesToNationalPokedexNum` (line 524), `sSpeciesToHoennPokedexNum` (line 108) and `sHoennToNationalOrder` (line 940); constants in `include/constants/pokedex.h` and `include/constants/species.h` | Table rows are macro calls `SPECIES_TO_NATIONAL(NAME)`, which expand to `[SPECIES_NAME - 1] = NATIONAL_DEX_NAME`. `NATIONAL_DEX_*` is an enum in National Dex order (NONE first, then BULBASAUR; `JOHTO_DEX_COUNT` is defined as NATIONAL_DEX_CELEBI and `NATIONAL_DEX_COUNT` as NATIONAL_DEX_DEOXYS), so values are implicit by position and a script must count entries. Internal ids in `species.h`: BULBASAUR 1 through CELEBI 251, then 25 unused `OLD_UNOWN_B..Z` slots 252 to 276, TREECKO 277 through CHIMECHO 411, EGG 412, `NUM_SPECIES` = SPECIES_EGG, and the Unown forms B onward after that. A comment in pokemon.c says the row order of the three tables does not matter. `NATIONAL_DEX_OLD_UNOWN_B` onward are enum entries after DEOXYS. |
| Charmap | `charmap.txt` (root, 1089 lines) | Repo's own format: `'<glyph>' = <hex>` and `NAME = <hex bytes>` lines. Samples: `' '` is 00, `'0'` is A1, `'A'` is BB, `'a'` is D5, `'é'` is 1B, `PKMN` is 53 54, `PLAYER` is FD 01, `'$'` is FF (string terminator). The table includes accented Latin letters. Parsed by the repo's `tools/preproc/charmap.cpp`. |
| Growth rate and experience | `src/data/pokemon/experience_tables.h` | Formula macros plus literals. See section 6. Growth constants: `include/constants/pokemon.h` (GROWTH_MEDIUM_FAST 0, ERRATIC 1, FLUCTUATING 2, MEDIUM_SLOW 3, FAST 4, SLOW 5). |

### pokefirered

Same shape as pokeemerald except where noted. Paths:
- Species names `src/data/text/species_names.h`, move names `src/data/text/move_names.h`, ability names `src/data/text/abilities.h` (`gAbilityNames` at line 162), species base data `src/data/pokemon/species_info.h` (same field names as pokeemerald; friendship is a literal such as 70), move data `src/data/battle_moves.h`, charmap `charmap.txt` (same format; `'0'` A1, `'A'` BB), experience `src/data/pokemon/experience_tables.h` (formula macros, same as pokeemerald).
- Items: `src/data/items.json` (JSON, not C). Each object has `english` (name), `itemId`, `price`, `holdEffect`, `holdEffectParam`, `description_english`, `importance`, `registrability`, `pocket`, `type`, `fieldUseFunc`, `battleUsage`, `battleUseFunc`, `secondaryId`. A `src/data/items.json.txt` template exists beside it; the build generates the C table from the JSON. This is the easiest item source to parse of the three Gen 3 repos.
- Dex tables: `src/pokemon.c` has `sSpeciesToNationalPokedexNum` (line 519), `sSpeciesToHoennPokedexNum` (line 103), `sHoennToNationalOrder` (line 935), with the same `SPECIES_TO_NATIONAL(NAME)` row style; `include/constants/pokedex.h` has `NATIONAL_DEX_NONE`, BULBASAUR, DEOXYS, then OLD_UNOWN_B onward, and `NATIONAL_DEX_COUNT` is NATIONAL_DEX_DEOXYS.

### pokeruby (Ruby, Sapphire, German builds)

| Data | Path | Format and notes |
| --- | --- | --- |
| Species names | `src/data/text/species_names_en.h`, `src/data/text/species_names_de.h` | `gSpeciesNames`, `[SPECIES_X] = _("NAME")`. The German file holds German names. |
| Move names | `src/data/text/move_names_en.h`, `src/data/text/move_names_de.h` | Same style. |
| Item names | `src/data/items_en.h`, `src/data/items_de.h` | `gItems[]` structs with `.name = _("...")`, `.itemId`, `.price`, `.holdEffect`, `.holdEffectParam`, `.description`, `.importance`, `.pocket`, `.type`, `.fieldUseFunc`. Descriptions are separate files (`item_descriptions_en.h`, `_de.h`). |
| Ability names | `data/text/ability_names.inc` and `data-de/text/ability_names.inc` | Assembly, label `gAbilityNames`, one `.string "NAME$", 13` per ability id (each entry padded to 13 bytes), starting with `-------`. Ids in `include/constants/abilities.h`. Not C, unlike Emerald and FireRed. |
| Species base data | `src/data/pokemon/base_stats.h` | One file for all builds, `gBaseStats` with designated initializers: `.baseHP .baseAttack .baseDefense .baseSpAttack .baseSpDefense .baseSpeed`, `.type1`, `.type2`, `.catchRate`, `.expYield`, `.evYield_*`, `.item1`, `.item2`, `.genderRatio`, `.eggCycles`, `.friendship`, `.growthRate`, `.eggGroup1`, `.eggGroup2`, `.ability1`, `.ability2`. Field names differ from Emerald and FireRed (separate type1/type2, ability1/ability2). It also defines helper macros (`PERCENT_FEMALE`, `OLD_UNOWN_BASE_STATS`). |
| Move data | `src/data/battle_moves.c` | `gBattleMoves[]`, same fields as Emerald (`.effect .power .type .accuracy .pp .secondaryEffectChance ...`). |
| Internal species id to National Dex | `src/pokemon_1.c`: `gSpeciesToNationalPokedexNum[]` (line 443), `gHoennToNationalOrder[]` (line 859) and a Hoenn table; `include/constants/species.h` | `gSpeciesToNationalPokedexNum` lists `NATIONAL_DEX_*` constants in species-id order, each followed by a `// SPECIES_X` comment, so rows pair up by order. The `NATIONAL_DEX_*` constants themselves are defined in `include/constants/species.h` (code search; pokeruby has no `include/constants/pokedex.h`). Internal ids match Emerald (BULBASAUR 1, CELEBI 251, OLD_UNOWN_B 252, TREECKO 277, CHIMECHO 411, EGG 412). |
| Charmap | `charmap.txt` (root) | Same `'<glyph>' = <hex>` format as Emerald. |
| Experience | `src/data/pokemon/experience_tables.h` | Literal numbers only. See section 6. |

## 6. Experience data (item 5)

### Gen 3: pokeemerald, pokefirered, pokeruby

- pokeemerald and pokefirered (`src/data/pokemon/experience_tables.h`): the table `gExperienceTables[][MAX_LEVEL + 1]` is built from formula macros named `EXP_SLOW`, `EXP_FAST`, `EXP_MEDIUM_FAST`, `EXP_MEDIUM_SLOW`, `EXP_ERRATIC` and `EXP_FLUCTUATING`, built on `SQUARE` and `CUBE` helpers. The first two cells of every row (level 0 and level 1) are literals, 0 and 1. Levels 2 to 100 are macro calls with the level as the argument.
- pokeruby (`src/data/pokemon/experience_tables.h`): `gExperienceTables[][101]` holds only literal numbers, one per line, each with a level comment.
- Row layout in all three files: 8 rows of 101 cells (levels 0 to 100), in the order of the `GROWTH_*` constants: Medium Fast, Erratic, Fluctuating, Medium Slow, Fast, Slow, then two rows labelled "Medium Fast copy 2" and "copy 3" with a to-do comment saying their use is unknown.
- **Medium Slow at level 1 is 1** in all three repos (level 0 is 0; pokeruby's literal row then goes 9 at level 2 and 57 at level 3, and the Emerald/FireRed macro gives the same 9 and 57 for levels 2 and 3 by my arithmetic). The Medium Slow formula itself would give -54 at level 1; the file overrides that with the literal 1.
- Formulas as the macros define them (n is the level, C integer division, each product computed before dividing):
  - Medium Fast: n^3
  - Slow: 5*n^3/4
  - Fast: 4*n^3/5
  - Medium Slow: 6*n^3/5 - 15*n^2 + 100*n - 140
  - Erratic: n <= 50: (100-n)*n^3/50; 51 to 68: (150-n)*n^3/100; 69 to 98: ((1911-10n)/3)*n^3/500; 99 and up: (160-n)*n^3/100
  - Fluctuating: n <= 15: (((n+1)/3)+24)*n^3/50; 16 to 36: (n+14)*n^3/50; 37 and up: ((n/2)+32)*n^3/50
- Because the file mixes macros and literals, the dev-time script should evaluate the formulas itself (or compute from them) and cross-check a few cells, not copy the C text.

### Gen 1 and Gen 2: pokered, pokeyellow, pokegold, pokecrystal

Both generations use a coefficient table plus a routine. There is no lookup table of per-level totals in either.

- Table: `data/growth_rates.asm` in all four repos, 6 entries of 4 bytes each, indexed by the `GROWTH_*` constant (defined in `constants/pokemon_data_constants.asm`). Each entry packs numerator and denominator of the n^3 term, the n^2 coefficient (signed magnitude), the n coefficient and the constant to subtract. Table label is `GrowthRateTable` in pokered and pokeyellow, `GrowthRates` in pokegold and pokecrystal. Values, identical in Gen 1 and Gen 2, as exp = a/b*n^3 + c*n^2 + d*n - e:
  - 0 Medium Fast: 1/1, 0, 0, 0
  - 1 Slightly Fast: 3/4, 10, 0, 30
  - 2 Slightly Slow: 3/4, 20, 0, 70
  - 3 Medium Slow: 6/5, -15, 100, 140
  - 4 Fast: 4/5, 0, 0, 0
  - 5 Slow: 5/4, 0, 0, 0
- Routine: `engine/pokemon/experience.asm`. pokered and pokeyellow: `CalcExperience` (exp needed for level in register d, using the multiply and divide helpers) and `CalcLevelFromExperience`. pokegold and pokecrystal: `CalcExpAtLevel` and `CalcLevel`. Both loop the level upward and compare against the creature's exp.
- Gen 2 known bug, acknowledged in the code comment above `CalcExpAtLevel` and in pokecrystal's `docs/bugs_and_glitches.md`: experience underflows for level 1 creatures of the Medium Slow rate. With the table above and integer division the polynomial is 1 - 15 + 100 - 140 = -54 at level 1 (my arithmetic), which the 3-byte result wraps.

## 7. Answers in brief

1. Data files (item 1): sections 4 and 5. Gen 1 and Gen 2 are RGBDS assembly under `data/` and `constants/`; Gen 3 is C under `src/data/`, with two exceptions (pokefirered items are JSON, pokeruby ability names are assembly `.inc`). Charmaps: `constants/charmap.asm` (Gen 1 and 2) and `charmap.txt` at the root (Gen 3). Internal index to Dex: Gen 1 `data/pokemon/dex_order.asm`; Gen 2 index equals the Dex number, and `data/pokemon/gen1_order.asm` maps Gen 1 index to Gen 2 species; Gen 3 `src/pokemon.c` tables (pokeruby `src/pokemon_1.c`) plus `NATIONAL_DEX_*` constants.
2. SHA-1 files (item 2): `roms.sha1` (Gen 1 and 2), `rom.sha1` (Emerald), one `<target>.sha1` per build in pokeruby and pokefirered. Primary hashes are in the table in section 2.
3. Non-English (item 3): German Ruby and Sapphire (pokeruby master), Australian Crystal (pokecrystal master, English text), French, Italian and Spanish Emerald only on the non-default `multi-language` branch of pokeemerald, Japanese Emerald in the separate pret/pokeemerald-jp repo (assembly level). No pret repo for any other Japanese or other-language Gen 1-3 release.
4. LICENSE (item 4): none at the root of any of the seven repos; Gen 3 repos only carry licenses for vendored tools under `tools/`.
5. Experience (item 5): pokeemerald and pokefirered use formula macros for levels 2 to 100 with literal 0 and 1 in the first two cells; pokeruby uses literal numbers. Medium Slow at level 1 is 1 in all three. pokered and pokecrystal (and their siblings) use a 6-row coefficient table plus a routine, no lookup table.

## 8. Open gaps and cautions

- The hashes were read from the repo files and READMEs. They were not compared with real ROM files or a No-Intro DAT (no ROM downloads allowed here).
- Revision labels such as Ruby rev1 = V1.1, rev2 = V1.2, German rev1, FireRed and LeafGreen rev1, and the `_switch` builds come from Makefile target names and the `GAME_REVISION` value, not from a statement by pret. pret labels the Red ROM only "(UE)", so "Red US 1.0" is this project's label.
- pret/pokeemerald-jp was read only at root-listing and README level (no `src/` or `include/` directory; its data layout is unknown).
- The `multi-language` branch of pokeemerald was read only at README, Makefile and sha1 level. Its data file layout was not compared with master.
- The `NATIONAL_DEX_*` enum values in pokeemerald and pokefirered are implicit by position. A script must count entries and assert anchors (CELEBI 251, DEOXYS 386); the count was not done here.
- The Gen 1 and Gen 2 per-species values for pokeyellow and pokegold were not compared with pokered and pokecrystal. Only the layout was compared.
- Item names for Gen 3 live in different shapes per repo (C structs in pokeemerald and pokeruby, JSON in pokefirered), so one parser per shape is needed.
- Gen 3 experience: only the first cells of the Medium Slow rows were spot-checked in the three repos, plus the macro definitions in pokeemerald and pokefirered. Whole tables were not computed or compared.
- Unslop pass: not run on this file beyond writing plainly; no commits made.

