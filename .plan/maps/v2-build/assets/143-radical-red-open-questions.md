# Radical Red open questions: amendment for spec §5.4, §5.7, §6.4, §6.5, §7.5, §7.8, §7.9 and §17

Resolves [Which Radical Red layout questions are still open?](../tickets/143-radical-red-open-questions.md). `spec.md` isn't edited here. Build tickets cite this file as "amendment 143".

Decided in auto mode on 2026-12-30. The main thread asked each question with a recommendation, and a grilling subagent answered in the owner's place.

"CFRU" means Skeli789/Complete-Fire-Red-Upgrade at `b637a27898b14e25dd24d0f69a3e302f0069deb8`. Radical Red's source is closed, so a CFRU fact is an expectation for Radical Red until the owner's ROM confirms it (part 9). "v1" is this repo's `v1-lua` tag, whose `data/gamesdb.lua:561` holds Radical Red values.

## 1. PP of a boxed Pokémon

`pp` is `null` for every move of a boxed `cfru` Pokémon. `Move.pp` becomes `number | null` in the API. `maxPp` and `ppUps` are still filled, from move data and the stored PP bonus byte.

- **Why.** A box record stores no PP. §7.9 already says a field the box doesn't store is `null`. The game refills PP when a Pokémon leaves the box (`CreateBoxMonFromCompressedMon`), so `maxPp` tells a client what it will have.
- `BattleMove.pp` stays a number. `Move.pp`'s `.describe()` says when it is null.
- A test asserts that `pp` is a number for party and opponent Pokémon in every format, and in Gen 1-3 boxes, so the wider type can't hide a decoder bug.
- **Excluded.** `pp = maxPp`. It shows a computed value as a stored one and has no value when the move table is unavailable.

## 2. Trainer B's ID

The `cfru` decoder reads trainer B's ID from the script variable `VAR_SECOND_OPPONENT`, not from `ExtensionState.trainerBTrainerId`. This replaces the ticket's wording.

- **Where.** Variable `0x5010` is stored at `gExpandedVars + 0x10 * 2`. `gExpandedVars` is `0x0203B174 + 0x200` (`include/new/ram_locs.h:138`), so the address is `0x0203B394`, a u16.
- **Why.** The game reads the variable for trainer B's party, name, class and prize money (`build_pokemon.c:259`, `battle_strings.c:810`, `multi.c:485`). In `overworld.c`, the default battle mode never writes the `ExtensionState` field when a script sets up two opponents through `FLAG_TWO_OPPONENTS`.
- **Profile key.** The address goes in the existing `gTrainerBattleOpponent_B` key, because CFRU lets each hack pick the variable. The key is required for `cfru`, so a missing one fails at load. Its doc comment says that in CFRU it points at the variable's storage.
- **Gate.** The ID counts only while `gBattleTypeFlags` has both the trainer bit and the two-opponents bit. It stays stale after a battle.
- **Excluded.** The `ExtensionState` field (`0x03000F5C` by hand count), and reading both.

## 3. Battle flags

`cfru` has its own flag table in format code. Gen 3's can't be reused: its two-opponents bit, `0x8000`, is the ghost battle bit in CFRU.

| Meaning | Bits (`include/constants/battle.h:50`) |
| --- | --- |
| double, trainer | `0x1`, `0x8` |
| two opponents | `0x200000` |
| partner | `0x40`, `0x400000` |
| no trainer table (whole battle) | link `0x2`, e-Reader `0x800`, Trainer Tower `0x80000`, frontier `0x100`, `0x2000000`, `0x4000000` |

- Trainer B's party is slots 3 to 5, as in Emerald.
- Trainer IDs `0x395` to `0x399` are frontier and raid trainers with no row in `gTrainers` (`IsFrontierTrainerId`, `include/new/frontier.h:76`). Each one nulls the table-derived fields of that trainer only, not of the other trainer.
- `trainers.count` still bounds the ID.

## 4. Weather, terrain and spikes

- **Weather.** Same u16 as Gen 3, with more bits. Rain is `0x1`, `0x2`, `0x4` and `0x1000`. Sandstorm is `0x8`, `0x10` and `0x4000`. Sun is `0x20`, `0x40` and `0x800`. Hail is `0x80` and `0x100`. The Battle Circus bit `0x8000` is masked off first, so on its own it gives `none`.
  - Fog (`0x200`, `0x400`) and strong winds (`0x2000`) give `null`. `none` appears only when no weather bit is left after that mask, and a test checks it. `.describe()` says `null` also covers a weather the enum has no name for.
  - **Known loss.** The map keeps API values the spec lacks out of this release, so the enum gains no `fog` or `strongWinds`. It is closed, so nothing can be added within `/api/v2` once it ships. The owner can still reverse this before the npm publish.
- **Terrain.** A u8 at `0x0203E028`: 0 `none`, 1 `electric`, 2 `grassy`, 3 `misty`, 4 `psychic` (`asm_defines.s:295`). Any other value gives `null`. The address is a decoder constant, like the box run at `0x0203CB44`.
- **Spikes.** The low 2 bits of the spikes byte. The higher bits hold Toxic Spikes, Stealth Rock and Sticky Web.

## 5. Bag and player

CFRU moved the bag out of save block 1, so amendment 017's "pocket offsets in save block 1" doesn't hold for `cfru`.

- The five pockets sit back to back in our pocket order, 4 bytes a slot, from `0x0203BB20`. Capacities are 450, 75, 50, 128 and 75. v1's five Radical Red pocket addresses (`0x0203BB20`, `0x0203C228`, `0x0203C354`, `0x0203C41C`, `0x0203C61C`) match the first four capacities exactly. The berries capacity rests on CFRU alone.
- The `cfru` address schema gains a required `sBagRegularItems`, the first slot. The `cfru` `bag` block is `{ pocketCapacities }` and strict. The decoder adds up the offsets.
- A profile that extends FireRed must set `"pocketOffsets": null` and state all five capacities. The strict schema rejects the leftover offsets. It can't catch leftover capacities, so a test pins Radical Red's five.
- Quantities and money are still XORed with FireRed's key at save block 2 `+0xF20`, because CFRU's patch to remove that is commented out (`bytereplacement:175`).
- `player` uses the Gen 3 block unchanged: money `0x290`, flags `0xEE0`.

## 6. The `RHHEXP` scan

- **When.** On every identification of a GBA ROM the adapter can read, exact hash included. The first request reads one range, `0x080000A0` to `0x08000409`, which holds the header and the whole scan window with room for a block that starts at `0x08000400`.
- **Match.** `RHHEXP` at an even address from `0x08000100` to `0x08000400`. `version` is the three bytes after it, and `tagged` is bit 0 of the next one.
- **Found.** Identification ends as `unidentified` with a new internal reason, `expansion`, before any signature or pick is looked at. `status.rom.expansion` is filled, and the header fields are still reported.
- **Not found.** `status.rom.expansion` is `null` and §5.4 goes on as before.
- **No answer.** A request that fails ends with no result, and the loop tries again, as header reads do today. A reply with no bytes for the range, or an adapter with no ROM access, gives `expansion: null` and goes on, so it can't retry forever.

## 7. `/manual-picks` on an expansion ROM

- `POST /manual-picks` returns `expansion_rom` (409) right after the `no_rom` check, as amendment 021 orders them. While identification is still running it keeps returning `pick_not_allowed`.
- `GET /manual-picks` returns `candidates: []` and `current: null`. `romKey` stays filled.
- Saved and session-only picks aren't applied. Saved ones stay in the file.
- `POST /manual-picks/forget` returns `forget_not_allowed`, since no pick applied.
- The viewer already has text for the refusal (`ConnectionScreen.tsx:111`, `ManualPick.tsx:43`). It needs the version from `status`, which this fills.

## 8. Spec §17

| Item | For CFRU |
| --- | --- |
| 4, Pokémon schema | closed by amendment 016, with `Move.pp` changed in part 1 |
| 5, `player` and `bag` | closed by amendment 017, with the bag changed in part 5 |
| 6, profile schema and `features.boxes` | closed by amendment 018. The flag stays false until ticket 148 promotes a box golden |
| 11, species-info stride and signature | closed by amendment 023. Its hack-side work goes to ticket 144: the `test:local` hack check, its ledger row, the release-gate rule, the stride measure and the wrong-stride test |

## 9. The Radical Red profile

- **Shape.** `radical-red-4.1` is a `hack` that extends `firered-us-1.0` with `dataFormat: "cfru"`. The loader already allows that. `player` and `constants` use the Gen 3 schemas. `addresses` is Gen 3's plus the required `gTrainerBattleOpponent_B` and `sBagRegularItems`. `bag` is part 5's.
- **Identification.** The profile states its own `identify`: the hashes of the owner's 4.1 ROM, FireRed's header, and a signature of the words at `0x080001BC`, `0x080001C8` and `0x080001CC` with Radical Red's values. With no hash, the matching signature wins over FireRed's failing one on the shared header.
  - v1 lists SHA-1 `964F951A0FDAF209E4EA1344883EF0D557BB3A80` without a version. It goes in only if the owner's 4.1 ROM has it.
  - The signature must fail on retail FireRed. A synthetic test covers two profiles that share a header.
  - Known gap: other Radical Red versions could hold the same three words and load this profile when there is no hash.
- **Trainer tables.** `find-rom-tables` also prints a `trainerTables` fragment, which amends 018's "by hand". Bases come from the pointer words `0x0800FC00` (trainers), `0x0811B4B4` (class names) and `0x080259CC` (money).
  - Trainers: walk `0x28`-byte rows. Accept a row with party size 0 and a null party pointer, since row 0 is one. Stop at a row with an unterminated name, a party size above 6, or a party pointer outside ROM. Trim trailing empty rows.
  - Class names: 107, labelled as CFRU's `NUM_TRAINER_CLASSES` and not measured.
  - Money: up to and including the `0xFF` row, which is the fallback. The walk is capped and fails when it finds no `0xFF` row.
  - The end of the trainer table is a guess, so the script prints the last few names of both tables and the first rejected row for the owner to review.

## 10. What needs the owner's ROM

Nothing here blocks synthetic work. [Ticket 144](../tickets/144-radical-red-rom-tables.md) can't pass the release gate without the owner's ROM, because amendment 023 wants a passing ledger row for a profile that declares an `info` table. Until ticket 148 passes, Radical Red stays unsupported.

Every read below needs Radical Red 4.1 running in mGBA with the bridge script loaded and a save open. Start the program from the repo folder and leave it running:

```sh
bun server/src/main.ts --debug --no-browser
```

**Check 1, in ticket 144: hash, ROM words and the bag.** Run in a second terminal, anywhere in the overworld:

```sh
curl -s http://127.0.0.1:7425/api/v2/status; echo
for r in 0x08000100:778 0x080001BC:20 0x0800FC00:4 0x0811B4B4:4 0x080259CC:4 0x0203988C:40 0x0203BB20:64; do
  curl -s "http://127.0.0.1:7425/debug/read?address=${r%:*}&length=${r#*:}"; echo
done
```

| Read | Expected |
| --- | --- |
| status | `rom.crc32`. mGBA gives no SHA-1, so the ROM file commands below give it |
| `0x08000100` | no `524848455850` (`RHHEXP`) in the hex |
| `0x080001BC` | bytes 0-3, 12-15 and 16-19 are the three signature words. The last one, at `0x080001CC`, should differ from FireRed's `040c2508` |
| `0x0800FC00`, `0x0811B4B4`, `0x080259CC` | pointers to the trainer, class name and money tables |
| `0x0203988C` | five pointer and capacity pairs: the part 5 addresses with 450, 75, 50, 128, 75. If the pockets aren't back to back, `bag` needs one offset per pocket |
| `0x0203BB20` | the first bag items: item ID, then the XORed quantity |

**ROM file commands, in ticket 144.** Run from the repo folder. The first line finds the ROM by name and prints its path. If it prints nothing, rename the file so that it contains `radical red`.

```sh
ROM="$(find ~ -iname '*radical*red*.gba' -print -quit 2>/dev/null)"; echo "$ROM"
sha1sum "$ROM"
bun scripts/find-rom-tables.ts "$ROM"
PMR_ROM_RADICAL_RED_4_1="$ROM" bun run test:local --record
```

- `sha1sum` gives the SHA-1 for `identify`, and settles whether v1's hash goes in. It works today.
- `find-rom-tables` prints the table fragments and the last names for the owner to review. Ticket 144 writes the script and keeps this command form.
- `test:local --record` writes the ledger row the release gate wants. The command exists, but it skips hack profiles until ticket 144 adds the hack check and the profile.

**Check 2, in ticket 148 or sooner: a battle against two trainers.** Run during the battle, with a terrain active if the owner can set one:

```sh
for r in 0x02022B4C:4 0x020386AE:2 0x0203B394:2 0x03000F5C:2 0x02023F1C:2 0x0203E028:1; do
  curl -s "http://127.0.0.1:7425/debug/read?address=${r%:*}&length=${r#*:}"; echo
done
```

In order: battle flags with bits `0x200009` set, trainer A's ID, trainer B's ID from the variable, the same ID from `ExtensionState`, weather, terrain. Ticket 148 also checks trainer B's name on screen, because a wrong address gives a believable wrong trainer and no error.

**Also unconfirmed.** The badge flag IDs, `rivalNameOffset` and the three rival class IDs are inherited from FireRed. Ticket 148 checks them against the trainer card and a rival battle, with the app running as above:

```sh
curl -s http://127.0.0.1:7425/api/v2/player; echo
curl -s http://127.0.0.1:7425/api/v2/battle; echo
```

The badges must match the trainer card, and during a rival battle the opponent's name must be the one on screen. Both need ticket 145's decoders.

If Radical Red differs from CFRU, the profile value changes. A difference in format code (flag bits, terrain, trainer ID list) needs a ticket.

**First box capture, in ticket 148.** Boxes answer 503 while `features.boxes` is false. The owner uses a temporary user profile that is a full copy of the built-in Radical Red file, with the same ID and `features.boxes: true`. It still extends FireRed, since extending its own ID is a cycle. The wizard makes the copy and removes it afterwards. Then the built-in flag flips and the golden runs again against the built-in profile. The capture uses `bun run fixture:capture`, and ticket 148's wizard fills in its arguments, since they depend on the profile copy it makes.

## 11. Who builds what

- **Ticket 144:** part 9, the 023 work in part 8, check 1.
- **Ticket 145:** parts 1 to 7 and the `cfru` schemas in part 9.
- **Ticket 148:** check 2, the inherited values, the first box capture.
