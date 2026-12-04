# Reference data source: ROM identify hashes (ticket 019 sub-question)

Sub-question: where can the CRC32 and SHA-1 of each official Gen 1-3 Pokemon ROM revision be obtained, and under what terms?

Researched 2026-11-13. Status: complete within the tool limits; open gaps are listed near the end. No ROM was downloaded. DAT files and other fetches went to `/tmp/lrdb-019*` only and are not committed. Hash values in this file were produced from the parsed DAT by shell and checked by script (see "Checks run").

## Answer in brief

1. Best single source: the libretro-database No-Intro DATs for Game Boy, Game Boy Color and Game Boy Advance, as raw files on GitHub. Every entry carries `size`, `crc`, `md5` and `sha1`, so one download gives both identify lists. The repository is CC-BY-SA-4.0. The last import was 2026-10-08 (DAT version 2026.10.07), and imports land every 1 to 3 months.
2. No-Intro's own Data Usage License (updated 2026-09-11) allows free use of its data, commercial use included, with no attribution. DAT-o-MATIC sits behind a click-through terms gate, its Privacy Policy says it detects and blocks automated programs, and it returned no data to scripted requests. Do not build a script on it. Download by hand, or take the libretro copy.
3. Cross-checks: the pret `*.sha1` files and BizHawk's `gamedb_*.txt` give SHA-1 only. For the five primary revisions, the libretro DAT, pret and BizHawk agree.
4. Size of a hand-kept table: 12 main-series games, 96 official retail dumps across all regions and revisions (19 English-language), plus 3 debug builds and 2 Switch re-releases. See section 4.
5. The five primary revisions are in section 3. The 21 English-language revisions are in the appendix.
6. My reading, for the ticket to accept or drop: seed the table from the libretro DATs pinned to commit `9a899f5b13ed1c355491e342203be29bc573323b`, cross-check SHA-1 against pret, and record the pinned commit next to the table.

## 1. No-Intro / DAT-o-MATIC

Sources: `https://datomatic.no-intro.org/terms.html` (raw HTML, fetched 2026-11-13), `https://no-intro.org/` (raw), `https://wiki.no-intro.org/index.php?title=Database_Navigation_Guide` (raw wikitext).

Free to use. `terms.html` bundles four documents: Terms, Copyright and Intellectual Property Disclaimer (updated 2026-09-11), User-Uploaded Images and Copyright Policy (2026-09-11), Data Usage License (2026-09-11) and Privacy Policy (2026-11-03). The Data Usage License covers "the data made available through this website" and does not name DAT files. Section 1 reads: "may be freely used, copied, reproduced, modified, adapted, combined, published, distributed, and otherwise reused by anyone for any lawful purpose, to the extent that the website operator owns or controls the applicable rights or is authorized to grant such permission. You may use the Data in personal, commercial, academic, governmental, nonprofit, or other projects, including projects that are sold or otherwise generate revenue. No permission, attribution, citation, backlink, or acknowledgment of the website or its operators is required for such use." Section 2: "You are also not required to include a link to this website, identify the website as the source of the Data, or reproduce this license in your project." Section 3 limits the licence to rights the operator owns and excludes third-party trademarks and material. Section 5 provides the data "as is" with no accuracy guarantee. No fee is mentioned.

How the official download works. The wiki's Database Navigation Guide, "Downloading DATs": "Go to the 'Download' section"; "Choose the system you want to download the dat for, or choose 'Daily' to download a daily-generated pack of DATs."; "Change the settings from the defaults, if you want. Click the download button and follow the on-screen instructions."

The terms gate. The home page and `index.php?page=download&s=23` both returned only: "To use DAT-o-MATIC, please read and accept our Terms and Conditions, which include the Privacy Policy." with a POST form (CSRF token, "I accept" button). Whether a download also needs an account is not shown. The Privacy Policy mentions accounts (screen name and password), tickets, and "Download records: 60 days, then deleted automatically."

Scripted or automated download. No clause in the Terms, Data Usage License or Image Policy allows or forbids it. I searched the page text for automat, robot, scrap, crawl, spider, bulk, bot, script, abuse, excessive, prohibit and "agree not". The only automation language is in the Privacy Policy's security paragraph. It keeps IP address, browser identification, session identifier and requested pages "to detect and block abuse, attacks, spam, and automated programs (bots)", says "A ban can be applied automatically when the security checks detect suspicious activity", and lists single-IP bans of 3 days and IP-range bans "used against automated attacks" of 90 days. Observed 2026-11-13: a plain scripted GET of a record page (`index.php?n=1961&page=show_record&s=23`) returned HTTP 200 with a body of only `ԅ(≖‿≖ԅ)`, and the WebFetch tool got the same. I did not script the terms acceptance, because that would sidestep the bot control. Reading: scripted download is neither granted nor forbidden in writing, but the site blocks it in practice.

Project stance on dumps. `no-intro.org` says: "No-Intro catalogs the best available copies of ROMs and digital games, providing DAT files for ROM managers, and an online database." and "We do NOT help or encourage users to download or otherwise obtain any of the listed dumps." The project never needs a ROM to build the lists, which fits.

Hash fields in an official DAT. I could not read an official DAT (open gap 1). Search-tool views of DAT-o-MATIC record pages show, per file, size, CRC32, MD5, SHA-1 and SHA-256, plus a serial. For the Emerald record (`index.php?n=1961&page=show_record&s=23`) the view shows `1961 - Pokemon - Emerald Version (USA, Europe).gba`, 16,777,216 bytes, CRC32 `1f1c08fb` and MD5 `605b89b67018abcea91e693a4dd25be3`, which equal the libretro DAT values. The same search results mention a user note on another record saying the "sha256 is wrong on the dat file", which would mean official DATs carry SHA-256. I did not fetch those pages, so treat this as secondary. The libretro conversion keeps size, CRC32, MD5 and SHA-1 and drops SHA-256 (section 2).

Labels that matter for classification. Wiki, same guide: "Licensed = The original console manufacturer (like Nintendo) approved that game for sale for that console at some point. ... Official re-releases inherit the licensed status of their original release, and have an additional tag to distinguish them." and "Pirate = Unlicensed games using assets that have been used without consent of the owner." So `(Switch)` marks an official re-release and `(Pirate)` an unlicensed one.

## 2. libretro-database (libretro/libretro-database)

Repository facts, fetched with `gh api` and `curl` on 2026-11-13.

- License: CC-BY-SA-4.0. Source: GitHub license API `https://api.github.com/repos/libretro/libretro-database/license` returned `spdx_id: CC-BY-SA-4.0`; the `LICENSE` file at `https://github.com/libretro/libretro-database/blob/master/LICENSE` is the CC BY-SA 4.0 legal text.
- The README says nothing about the licence of imported data. It describes `metadat/no-intro` as "Bulk import from upstream No-Intro databases. Generally non-disc-based systems." and lists No-Intro (`http://datomatic.no-intro.org`) as the source of all three Game Boy DATs, converted by `https://github.com/robloach/libretro-dats`. It also says RetroArch keys small ROMs by CRC ("CRC checksum for systems with smaller file sizes"). A search of the README for licen, CC and Creative Commons found nothing.
- Default branch `master`. Master HEAD at fetch time: `5e01cef0d4d264e05f8021d89e6b4a193fd50aa7` (2026-11-11T23:54:46Z, "Fix DAT syntax errors and PSP genre serials (#1775)").
- The three DATs for this project live in `metadat/no-intro/`:

| File | Bytes | Git blob SHA | Entries (`game (` blocks) |
|---|---|---|---|
| `Nintendo - Game Boy.dat` | 494,585 | `ed691437a611582b6b014cef8095cbeed375f6c2` | 2,115 |
| `Nintendo - Game Boy Color.dat` | 625,655 | `e3426f1df173653a4d5195a34366475ba836655f` | 2,433 |
| `Nintendo - Game Boy Advance.dat` | 963,559 | `5d27985aa64e006611219750aa9a6e21e7d9db36` | 3,503 |

- I downloaded each from `https://raw.githubusercontent.com/libretro/libretro-database/master/metadat/no-intro/<name>.dat`. `git hash-object` on each local file matched the blob SHA above, so the copies are byte-identical to master HEAD.
- Last update: all three files were last touched by commit `9a899f5b13ed1c355491e342203be29bc573323b`, 2026-10-08T20:53:24Z, "Update Redump, TOSEC, and No-Intro (#1738)" (`gh api repos/libretro/libretro-database/commits?path=metadat/no-intro/<file>&per_page=1`). The `version` header in each of the three DATs reads `2026.10.07`. Pinning the raw URL to that commit gives the same blobs.
- Cadence: the last 8 commits touching the GBA DAT are dated 2026-10-08, 2026-08-01, 2026-05-02, 2026-03-30, 2026-01-17, 2025-11-10, 2025-08-07 (two). That is one import every 1 to 3 months, so a new No-Intro revision can reach libretro late.
- Format: clrmamepro text DAT. Each entry is `game ( name "..." region "..." [serial "..."] rom ( name "..." size N crc XXXXXXXX md5 ... sha1 ... [serial "..."] ) )`. Every `rom` line in all three DATs (8,051 entries in total) carries `size`, `crc`, `md5` and `sha1`. There is no `sha256` field. A `serial` field exists on 3 (GB), 62 (GBC) and 3,124 (GBA) entries. Counted with `awk` over the downloaded files. Hex is upper case.
- Licence reading, mine and not legal advice: No-Intro's Data Usage License (section 1) is the permissive term for the data, and the repository licence covers libretro's own work. A hand-written table of hashes copies facts. I did not assess whether copying the DAT files themselves would trigger CC-BY-SA share-alike, and the project does not need to.

## 3. Primary revisions (libretro No-Intro DAT entries)

Source: the three libretro DATs above (master `5e01cef`, DAT version `2026.10.07`). Values are copied by shell from the parsed DAT lines. "Entry name" is the exact `game` name. Each entry also carries an MD5, not shown here.

| Wanted | DAT | Entry name | Size (bytes) | CRC32 | SHA-1 |
|---|---|---|---|---|---|
| Red US 1.0 | GB | `Pokemon - Red Version (USA, Europe) (SGB Enhanced)` | 1048576 | `9F7FDD53` | `EA9BCAE617FDF159B045185467AE58B2E4A48B9A` |
| Crystal US 1.1 (Rev 1) | GBC | `Pokemon - Crystal Version (USA, Europe) (Rev 1)` | 2097152 | `3358E30A` | `F2F52230B536214EF7C9924F483392993E226CFB` |
| Emerald US | GBA | `Pokemon - Emerald Version (USA, Europe)` | 16777216 | `1F1C08FB` | `F3AE088181BF583E55DAF962A92BB46F4F1D07B7` |
| FireRed US 1.0 (Rev 0) | GBA | `Pokemon - FireRed Version (USA, Europe)` | 16777216 | `DD88761C` | `41CB23D8DCCC8EBD7C649CD8FBB58EEACE6E2FDC` |
| Ruby US 1.0 (Rev 0) | GBA | `Pokemon - Ruby Version (USA, Europe)` | 16777216 | `F0815EE7` | `F28B6FFC97847E94A6C21A63CACF633EE5C8DF1E` |

Naming notes. No-Intro leaves Rev 0 untagged, so the project's "1.0" is the entry with no `(Rev N)` tag. English Red has one entry only (no Rev tags). Crystal Rev 0 is named `(USA)` and Rev 1 is named `(USA, Europe) (Rev 1)`. Serial fields in the DAT: Red `APAU`, Emerald `BPEE`, FireRed `BPRE`, Ruby `AXVE`, Crystal Rev 0 `BYTE`, Crystal Rev 1 none.

Sibling revisions found next to the primaries, same source:

| DAT | Entry name | Size | CRC32 | SHA-1 |
|---|---|---|---|---|
| GBC | `Pokemon - Crystal Version (USA)` (Rev 0) | 2097152 | `EE6F5188` | `F4CD194BDEE0D04CA4EAC29E09B8E4E9D818C133` |
| GBC | `Pokemon - Crystal Version (Australia)` | 2097152 | `BB6DD80C` | `A0FC810F1D4E124434F7BE2C989AB5B5892DDF36` |
| GBA | `Pokemon - FireRed Version (USA, Europe) (Rev 1)` | 16777216 | `84EE4776` | `DD5945DB9B930750CB39D00C84DA8571FEEBF417` |
| GBA | `Pokemon - FireRed Version (USA, Europe) (Rev 10) (Switch)` | 16777216 | `31554C22` | `BAA452D0B24629DD7782CFC07A8984085DDE1311` |
| GBA | `Pokemon - Ruby Version (USA, Europe) (Rev 1)` | 16777216 | `61641576` | `610B96A9C9A7D03D2BAFB655E7560CCFF1A6D894` |
| GBA | `Pokemon - Ruby Version (USA, Europe) (Rev 2)` | 16777216 | `AEAC73E6` | `5B64EACF892920518DB4EC664E62A086DD5F5BC8` |

The `(Switch)` entries are Nintendo Switch re-release dumps (FireRed and LeafGreen only). No Pokemon entry in the three DATs carries a `Virtual Console` tag (checked by `grep` on the 111 plus 55 Pokemon-named entries; the GBA DAT has 190 Virtual Console entries for other games, the GBC DAT has 1, the GB DAT has 0).

## 4. Count of Gen 1-3 Pokemon dumps in the three DATs

Method. I matched `Pok.{0,3}mon` or `Pocket Monster` over all 8,051 entries and grouped the matches into the 12 main-series games by title pattern in each language (English, German, French, Italian, Spanish, and Japanese romaji such as `Pocket Monsters - Aka`). For the GBA I checked the grouping against the DAT `serial` prefixes AXV (Ruby), AXP (Sapphire), BPE (Emerald), BPR (FireRed) and BPG (LeafGreen). The serial counts match the name counts (Ruby 15, Sapphire 14 plus one pirate with no serial, Emerald 6, FireRed 9, LeafGreen 9). "Retail" means licensed and released: no `(Debug)` tag, no `(Pirate)` tag, no Taiwan, Hong Kong or Korea region tag, and no `(Switch)` tag.

| Game | All | Retail | en | de | fr | it | es | ja | Debug | Switch | Unlicensed or pirate |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Red (GB) | 8 | 7 | 1 | 1 | 1 | 1 | 1 | 2 | 0 | 0 | 1 |
| Blue (GB) | 8 | 6 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 1 |
| Green (GB, Japan only) | 3 | 2 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 1 |
| Yellow (GB) | 11 | 9 | 1 | 1 | 1 | 1 | 1 | 4 | 1 | 0 | 1 |
| Gold (GBC) | 10 | 7 | 1 | 1 | 1 | 1 | 1 | 2 | 0 | 0 | 3 |
| Silver (GBC) | 8 | 7 | 1 | 1 | 1 | 1 | 1 | 2 | 0 | 0 | 1 |
| Crystal (GBC) | 9 | 8 | 3 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 1 |
| Ruby (GBA) | 15 | 14 | 3 | 2 | 2 | 2 | 2 | 3 | 1 | 0 | 0 |
| Sapphire (GBA) | 15 | 14 | 3 | 2 | 2 | 2 | 2 | 3 | 0 | 0 | 1 |
| Emerald (GBA) | 6 | 6 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | 0 |
| FireRed (GBA) | 9 | 8 | 2 | 1 | 1 | 1 | 1 | 2 | 0 | 1 | 0 |
| LeafGreen (GBA) | 9 | 8 | 2 | 1 | 1 | 1 | 1 | 2 | 0 | 1 | 0 |
| Total | 111 | 96 | 19 | 13 | 13 | 13 | 13 | 25 | 3 | 2 | 10 |

Reading the table.

- Retail by generation: Gen 1 has 24, Gen 2 has 22, Gen 3 has 50, which is 96.
- "en" is the USA, Europe and Australia entries. The `ja` column includes the Japanese `(Pokemon Box)` Ruby and Sapphire cartridges (one each).
- The 3 debug builds are Blue (USA, Europe), Yellow (USA, Europe) and Ruby (Germany). The 2 Switch entries are FireRed and LeafGreen Rev 10.
- Not in the 12-game table: other Pokemon-named entries, GB 0, GBC 32, GBA 23. GBC holds Pokemon Card GB, Trading Card Game, Pinball, Puzzle Challenge, a Picross prototype, an Action Replay cheat cartridge and Taiwanese bootleg carts, some with Gen 3 names. GBA holds Pinball Ruby and Sapphire, Mystery Dungeon, 14 kiosk or event distribution carts and one unlicensed LeafGreen. None of these are main-series games.
- Sizing: a table of every retail dump is 96 rows of one 40-hex SHA-1 and one 8-hex CRC32. English-language only is 19 rows, or 21 with the two Switch re-releases. The appendix lists those 21.
- Entries named `(USA, Europe)` are one ROM serving both regions, so one profile covers both.

## 5. Other credible sources

pret `*.sha1` files (SHA-1 only, no CRC32). Seven repositories, default branch `master`. GitHub's license API returned 404 for all seven (no license file it recognises). Read with `gh api` and `curl` from `raw.githubusercontent.com`.

| Repo | Hash files | ROMs covered |
|---|---|---|
| `pret/pokered` | `roms.sha1` | `pokered.gbc`, `pokeblue.gbc`, `pokeblue_debug.gbc`, plus 2 `.patch` lines |
| `pret/pokeyellow` | `roms.sha1` | `pokeyellow.gbc`, `pokeyellow_debug.gbc`, plus 1 `.patch` line |
| `pret/pokegold` | `roms.sha1` | `pokegold.gbc`, `pokesilver.gbc`, 2 debug builds, plus 2 `.patch` lines |
| `pret/pokecrystal` | `roms.sha1` | `pokecrystal.gbc` (Rev 0), `pokecrystal11.gbc` (Rev 1), `pokecrystal_au.gbc`, 2 debug builds, plus 1 `.patch` line |
| `pret/pokeruby` | 14 files, `ruby*.sha1` and `sapphire*.sha1` | Ruby and Sapphire English Rev 0, 1 and 2, German Rev 0 and 1, 4 debug builds |
| `pret/pokeemerald` | `rom.sha1` | `pokeemerald.gba` only (English) |
| `pret/pokefirered` | 6 files | FireRed and LeafGreen Rev 0, Rev 1 and Switch |

How they relate to the DAT. The files list the SHA-1 of the ROM each decomp targets (I read the file names, not the READMEs). Of the 35 ROM lines, 27 equal a SHA-1 in the libretro DATs. The other 8 are 7 debug builds with no libretro entry (`pokegold_debug`, `pokesilver_debug`, `pokecrystal_debug`, `pokecrystal11_debug`, `pokeruby_debug`, `pokesapphire_debug`, `pokesapphire_de_debug`) and `pokesapphire_de` (`fa0bd1abe04fea17016f585454d0f1392f342a21`), whose SHA-1 differs from the DAT's `Pokemon - Saphir-Edition (Germany)` (SHA-1 `5A087835009D552D4C5C1F96BE3BE3206E378153`, CRC32 `6FCD7A98`). I did not investigate that mismatch. Three pret debug builds do match DAT entries: `pokeblue_debug`, `pokeyellow_debug` and `pokeruby_de_debug`. pret covers only the games it decompiles: Emerald has English only, and Japanese, French, Italian and Spanish ROMs have no pret hash.

BizHawk game database. `Assets/gamedb/gamedb_gb.txt`, `gamedb_gbc.txt` and `gamedb_gba.txt` in `TASEmulators/BizHawk` (master, last push 2026-11-10). Tab-separated rows keyed by an upper-case 40-hex SHA-1, then a status character (`!`, `G` or blank in the rows seen), a name, the system, and a final column of emulator hints such as `flashSize=131072;saveType=3;rtcEnabled=1`. There is no CRC32 column. Lines mentioning Pokemon or Pocket Monsters: GB 18, GBC 39, GBA 58. The names follow older No-Intro naming, so tags differ from the libretro DAT. License: GitHub reports `NOASSERTION`. The `LICENSE` file opens with "This repository contains original work chiefly in c# by the BizHawk team (which is all provided under the MIT License)" and then warns of licensing heterogeneity, so the licence of the gamedb files specifically is not settled. BizHawk supplies SHA-1 to the bridge, so this is the first-party list for that path.

Agreement on the five primaries (SHA-1 identical in the libretro DAT, pret and BizHawk):

| Primary | pret file | BizHawk row name |
|---|---|---|
| Red | `pret/pokered` `roms.sha1`, `pokered.gbc` | `Pokemon - Red Version (USA, Europe)` (gb) |
| Crystal Rev 1 | `pret/pokecrystal` `roms.sha1`, `pokecrystal11.gbc` | `Pokemon - Crystal Version (USA, Europe) (Rev A)` (gbc) |
| Emerald | `pret/pokeemerald` `rom.sha1` | `Pokemon - Emerald Version (USA, Europe)` (gba) |
| FireRed Rev 0 | `pret/pokefirered` `firered.sha1` | `Pokemon - FireRed Version (USA)` (gba) |
| Ruby Rev 0 | `pret/pokeruby` `ruby.sha1` | `Pokemon - Ruby Version (USA)` (gba) |

RetroArch databases. RetroArch's `.rdb` files are compiled from libretro-database (README: the "final `.rdb` compile"), so they carry the same hashes as section 2 and are not a separate source. RetroArch keys small ROMs by CRC, which fits its CRC32-only bridge.

Not checked: mGBA's own tables, ScreenScraper, Hasheous, RetroAchievements and TheGamesDB. None is a primary source for No-Intro hashes.

## Open gaps

1. No official No-Intro DAT file was read. DAT-o-MATIC served a terms gate or an emoticon-only body to scripted requests, and I did not script the acceptance. SHA-256 in official DATs rests on search-tool views of record pages. This does not change CRC32 and SHA-1, which the libretro DATs carry.
2. Unknown whether a DAT-o-MATIC download needs an account. The wiki says "follow the on-screen instructions" and the Privacy Policy mentions accounts.
3. The libretro copy dates from 2026-10-07 and I did not compare it with a current No-Intro DAT, so a revision added or renamed since then would be missing.
4. I did not check what each bridge hashes (mGBA, RetroArch and BizHawk: whole file or loaded image). The DAT hashes are of whole files at the listed sizes (GB 1 MiB, GBC 2 MiB, GBA 16 MiB for these titles).
5. The `pokesapphire_de` SHA-1 mismatch between pret and the DAT is uninvestigated and outside the five primaries.
6. The licence reading in section 2 is mine, not legal advice, and share-alike for copied DAT files is unassessed.

## Checks run

- `git hash-object` of each downloaded DAT equals the GitHub blob SHA in section 2.
- Entry counts per DAT come from `grep -c '^game ('` (2,115, 2,433, 3,503) and equal the row counts of the parsed tables (`wc -l`).
- Every 8-hex and 40-hex value in sections 3 and 5 and the appendix is checked by script against the parsed DAT, the pret lists and the commit and blob SHAs recorded here. Result: see the line below.
- pret SHA-1s were compared to DAT SHA-1s by script, case-insensitively (27 of 35 match).
- Scratch files: `/tmp/lrdb-019/` (DATs), `/tmp/lrdb-019-out/` (parsed TSV), `/tmp/lrdb-019-pret/`, `/tmp/lrdb-019-bizhawk/`, `/tmp/lrdb-019-terms/`, `/tmp/lrdb-019-nointro/`, `/tmp/lrdb-019-dom/`, `/tmp/lrdb-019-home/`. Not part of the repo.

## Appendix: English-language official revisions (21 rows)

Generated by `awk` from the libretro DATs at master `5e01cef` (DAT version `2026.10.07`): retail entries with no region tag other than USA, Europe or Australia, plus the two `(Switch)` entries. Excludes debug, pirate and unlicensed entries.

| Game | DAT | Entry name | Size (bytes) | CRC32 | SHA-1 |
|---|---|---|---|---|---|
| Red | GB | `Pokemon - Red Version (USA, Europe) (SGB Enhanced)` | 1048576 | `9F7FDD53` | `EA9BCAE617FDF159B045185467AE58B2E4A48B9A` |
| Blue | GB | `Pokemon - Blue Version (USA, Europe) (SGB Enhanced)` | 1048576 | `D6DA8A1A` | `D7037C83E1AE5B39BDE3C30787637BA1D4C48CE2` |
| Yellow | GB | `Pokemon - Yellow Version - Special Pikachu Edition (USA, Europe) (CGB+SGB Enhanced)` | 1048576 | `7D527D62` | `CC7D03262EBFAF2F06772C1A480C7D9D5F4A38E1` |
| Gold | GBC | `Pokemon - Gold Version (USA, Europe) (SGB Enhanced) (GB Compatible)` | 2097152 | `6BDE3C3E` | `D8B8A3600A465308C9953DFA04F0081C05BDCB94` |
| Silver | GBC | `Pokemon - Silver Version (USA, Europe) (SGB Enhanced) (GB Compatible)` | 2097152 | `8AD48636` | `49B163F7E57702BC939D642A18F591DE55D92DAE` |
| Crystal | GBC | `Pokemon - Crystal Version (Australia)` | 2097152 | `BB6DD80C` | `A0FC810F1D4E124434F7BE2C989AB5B5892DDF36` |
| Crystal | GBC | `Pokemon - Crystal Version (USA)` | 2097152 | `EE6F5188` | `F4CD194BDEE0D04CA4EAC29E09B8E4E9D818C133` |
| Crystal | GBC | `Pokemon - Crystal Version (USA, Europe) (Rev 1)` | 2097152 | `3358E30A` | `F2F52230B536214EF7C9924F483392993E226CFB` |
| Ruby | GBA | `Pokemon - Ruby Version (USA, Europe)` | 16777216 | `F0815EE7` | `F28B6FFC97847E94A6C21A63CACF633EE5C8DF1E` |
| Ruby | GBA | `Pokemon - Ruby Version (USA, Europe) (Rev 1)` | 16777216 | `61641576` | `610B96A9C9A7D03D2BAFB655E7560CCFF1A6D894` |
| Ruby | GBA | `Pokemon - Ruby Version (USA, Europe) (Rev 2)` | 16777216 | `AEAC73E6` | `5B64EACF892920518DB4EC664E62A086DD5F5BC8` |
| Sapphire | GBA | `Pokemon - Sapphire Version (USA, Europe)` | 16777216 | `554DEDC4` | `3CCBBD45F8553C36463F13B938E833F652B793E4` |
| Sapphire | GBA | `Pokemon - Sapphire Version (USA, Europe) (Rev 1)` | 16777216 | `BAFEDAE5` | `4722EFB8CD45772CA32555B98FD3B9719F8E60A9` |
| Sapphire | GBA | `Pokemon - Sapphire Version (USA, Europe) (Rev 2)` | 16777216 | `9CC4410E` | `89B45FB172E6B55D51FC0E61989775187F6FE63C` |
| Emerald | GBA | `Pokemon - Emerald Version (USA, Europe)` | 16777216 | `1F1C08FB` | `F3AE088181BF583E55DAF962A92BB46F4F1D07B7` |
| FireRed | GBA | `Pokemon - FireRed Version (USA, Europe)` | 16777216 | `DD88761C` | `41CB23D8DCCC8EBD7C649CD8FBB58EEACE6E2FDC` |
| FireRed | GBA | `Pokemon - FireRed Version (USA, Europe) (Rev 1)` | 16777216 | `84EE4776` | `DD5945DB9B930750CB39D00C84DA8571FEEBF417` |
| FireRed | GBA | `Pokemon - FireRed Version (USA, Europe) (Rev 10) (Switch)` | 16777216 | `31554C22` | `BAA452D0B24629DD7782CFC07A8984085DDE1311` |
| LeafGreen | GBA | `Pokemon - LeafGreen Version (USA, Europe)` | 16777216 | `D69C96CC` | `574FA542FFEBB14BE69902D1D36F1EC0A4AFD71E` |
| LeafGreen | GBA | `Pokemon - LeafGreen Version (USA, Europe) (Rev 1)` | 16777216 | `DAFFECEC` | `7862C67BDECBE21D1D69CE082CE34327E1C6ED5E` |
| LeafGreen | GBA | `Pokemon - LeafGreen Version (USA, Europe) (Rev 10) (Switch)` | 16777216 | `49DDF652` | `62B9FC77549DBC67032EB6CBD0EA6AD3B825690F` |
