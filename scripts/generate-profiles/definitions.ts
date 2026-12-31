import type {
  GbProfileDefinition,
  HeldBackDefinition,
  ProfileDefinition,
} from "./definition";

/**
 * The GF ROM header starts at 0x08000100. These words point at the species info, item and move
 * tables. The offsets are summed from `struct GFRomHeader` in pokeemerald's `src/rom_header_gf.c`:
 * speciesInfo at 0xBC, items at 0xC8 and moves at 0xCC from the struct start, so 0x1BC, 0x1C8 and
 * 0x1CC in the ROM. pokefirered's `struct GFRomHeader` (`src/rom_header_gf.c`) has the same field order up to
 * `moves`, and `sGFRomHeader` is at 0x08000100 in all four of its builds, so the words are the same.
 */
const GF_SIGNATURE = [
  { at: 0x080001bc, value: { symbol: "gSpeciesInfo" } },
  { at: 0x080001c8, value: { symbol: "gItems" } },
  { at: 0x080001cc, value: { symbol: "gBattleMoves" } },
] as const;

const NO_INTRO_GBA = {
  commit: "5e01cef0d4d264e05f8021d89e6b4a193fd50aa7",
  file: "metadat/no-intro/Nintendo - Game Boy Advance.dat",
} as const;

/**
 * One pokefirered build. The four builds share a repo, so the symbols are pinned to one commit on its
 * `symbols` branch and the SHA-1 files to one commit on `master`, which holds a `.sha1` per build. The
 * addresses move between builds in ROM only, and the table sizes and save layouts are the same.
 */
function pokefirered(build: {
  readonly id: string;
  readonly name: string;
  readonly gameCode: "BPRE" | "BPGE";
  readonly revision: 0 | 1;
  readonly sha1File: string;
  readonly symbolFile: string;
  readonly fixture?: "full";
}): ProfileDefinition {
  return {
    id: build.id,
    name: build.name,
    dataFormat: "gen3",
    artVersion: "firered-leafgreen",
    fixture: build.fixture ?? "none",
    sha1: {
      commit: "ce6406d8c2eaf46d543c8a2606de0c3cb1951982",
      file: build.sha1File,
    },
    noIntro: NO_INTRO_GBA,
    source: {
      repo: "pret/pokefirered",
      commit: "3b401eaf14f193946899eb7c056d5ac02a470126",
      symbolFile: build.symbolFile,
    },
    // pokefirered has no `gTrainerBattleOpponent_B`, because no FireRed or LeafGreen battle has two opposing trainers.
    addresses: [
      { key: "gPlayerParty", symbol: "gPlayerParty" },
      { key: "gPlayerPartyCount", symbol: "gPlayerPartyCount" },
      { key: "gEnemyParty", symbol: "gEnemyParty" },
      { key: "gEnemyPartyCount", symbol: "gEnemyPartyCount" },
      { key: "gSaveBlock1", symbol: "gSaveBlock1Ptr", pointer: true },
      { key: "gSaveBlock2", symbol: "gSaveBlock2Ptr", pointer: true },
      { key: "gPokemonStorage", symbol: "gPokemonStoragePtr", pointer: true },
      { key: "gBattleTypeFlags", symbol: "gBattleTypeFlags" },
      { key: "gBattleMons", symbol: "gBattleMons" },
      { key: "gBattleStruct", symbol: "gBattleStruct", pointer: true },
      { key: "gBattleResources", symbol: "gBattleResources", pointer: true },
      { key: "gMain", symbol: "gMain" },
      { key: "gBattlerPartyIndexes", symbol: "gBattlerPartyIndexes" },
      { key: "gBattleOutcome", symbol: "gBattleOutcome" },
      { key: "gBattleWeather", symbol: "gBattleWeather" },
      { key: "gBattleResults", symbol: "gBattleResults" },
      { key: "gSideStatuses", symbol: "gSideStatuses" },
      { key: "gSideTimers", symbol: "gSideTimers" },
      { key: "gTrainerBattleOpponent_A", symbol: "gTrainerBattleOpponent_A" },
      { key: "gMapHeader", symbol: "gMapHeader" },
    ],
    // pokefirered: badge flags are FLAG_BADGE01_GET to FLAG_BADGE08_GET (SYS_FLAGS 0x800 + 0x20 to 0x27). Money is
    // `SaveBlock1.money` at 0x290, the flag array `SaveBlock1.flags` at 0xEE0, and the XOR key
    // `SaveBlock2.encryptionKey` at 0xF20. Money and bag quantities are XORed with it, as in Emerald.
    player: {
      badgeFlags: [0x820, 0x821, 0x822, 0x823, 0x824, 0x825, 0x826, 0x827],
      moneyOffset: 0x290,
      flagsOffset: 0xee0,
      encryptionKeyOffset: 0xf20,
    },
    // pokefirered `struct SaveBlock1`: bagPocket_Items 0x310, KeyItems 0x3B8, PokeBalls 0x430, TMHM 0x464 and
    // Berries 0x54C, with BAG_ITEMS_COUNT 42, BAG_KEYITEMS_COUNT 30, BAG_POKEBALLS_COUNT 13, BAG_TMHM_COUNT 58
    // and BAG_BERRIES_COUNT 43. A slot is `struct ItemSlot` { u16 itemId; u16 quantity }.
    bag: {
      pocketOffsets: [0x310, 0x3b8, 0x430, 0x464, 0x54c],
      pocketCapacities: [42, 30, 13, 58, 43],
    },
    // pokefirered's `gSpeciesInfo` is 412 entries of 0x1C bytes, the same table as Emerald's.
    speciesInfo: { symbol: "gSpeciesInfo", speciesCount: 412 },
    // pokefirered `struct SaveBlock1.rivalName` at 0x3A4C (`include/global.h`), and TRAINER_CLASS_RIVAL_EARLY 81,
    // RIVAL_LATE 89 and CHAMPION 90 (`include/constants/trainers.h`), which `src/battle_message.c` prints with it.
    constants: {
      rivalNameOffset: 0x3a4c,
      rivalEarlyClass: 81,
      rivalLateClass: 89,
      championClass: 90,
    },
    // pokefirered: sizeof(struct Trainer) 40, trainer class names 13 bytes, struct TrainerMoney 2 bytes.
    trainerTables: {
      trainers: { symbol: "gTrainers", entrySize: 40 },
      classNames: { symbol: "gTrainerClassNames", entrySize: 13 },
      money: { symbol: "gTrainerMoneyTable", entrySize: 2 },
    },
    identify: {
      header: { gameCode: build.gameCode, revision: build.revision },
      // `sGFRomHeader` sits at 0x08000100 in all four builds and has the Emerald field order up to `moves`.
      signature: GF_SIGNATURE,
    },
  };
}

/**
 * One pokeruby build. The six English builds share a repo, so the symbols are pinned to one commit on its
 * `symbols` branch and the SHA-1 files to one commit on `master`. pokeruby has no GF ROM header in English
 * builds, so the signature is the two anchored words of amendment 036 item 2 (spec §5.4). Ruby and Sapphire
 * keep the save blocks and `PokemonStorage` as static globals, so those entries are static addresses.
 */
function pokeruby(build: {
  readonly id: string;
  readonly name: string;
  readonly gameCode: "AXVE" | "AXPE";
  readonly revision: 0 | 1 | 2;
  readonly sha1File: string;
  readonly symbolFile: string;
  readonly fixture?: "full";
}): ProfileDefinition {
  return {
    id: build.id,
    name: build.name,
    dataFormat: "gen3",
    artVersion: "ruby-sapphire",
    fixture: build.fixture ?? "none",
    sha1: {
      commit: "5784633ce4ef7ade1a7f2d2d0c288e3d5e6cdd7f",
      file: build.sha1File,
    },
    noIntro: NO_INTRO_GBA,
    source: {
      repo: "pret/pokeruby",
      commit: "78b19905a760095bc45eab2e36906c6e8c208dce",
      symbolFile: build.symbolFile,
    },
    // pokeruby names the opposing trainer `gTrainerBattleOpponent` and has no second one, so a Ruby or Sapphire
    // battle never has two opposing trainers. `gBattleStruct` is `(gSharedMem + 0x0)` in `include/ewram.h`.
    addresses: [
      { key: "gPlayerParty", symbol: "gPlayerParty" },
      { key: "gPlayerPartyCount", symbol: "gPlayerPartyCount" },
      { key: "gEnemyParty", symbol: "gEnemyParty" },
      { key: "gEnemyPartyCount", symbol: "gEnemyPartyCount" },
      { key: "gSaveBlock1", symbol: "gSaveBlock1" },
      { key: "gSaveBlock2", symbol: "gSaveBlock2" },
      { key: "gPokemonStorage", symbol: "gPokemonStorage" },
      { key: "gBattleTypeFlags", symbol: "gBattleTypeFlags" },
      { key: "gBattleMons", symbol: "gBattleMons" },
      { key: "gBattleStruct", symbol: "gSharedMem" },
      { key: "gMain", symbol: "gMain" },
      { key: "gBattlerPartyIndexes", symbol: "gBattlerPartyIndexes" },
      { key: "gBattleOutcome", symbol: "gBattleOutcome" },
      { key: "gBattleWeather", symbol: "gBattleWeather" },
      { key: "gBattleResults", symbol: "gBattleResults" },
      { key: "gSideStatuses", symbol: "gSideStatuses" },
      { key: "gSideTimers", symbol: "gSideTimers" },
      { key: "gTrainerBattleOpponent_A", symbol: "gTrainerBattleOpponent" },
      { key: "gMapHeader", symbol: "gMapHeader" },
    ],
    // pokeruby: badge flags are FLAG_BADGE01_GET to FLAG_BADGE08_GET (SYSTEM_FLAGS 0x800 + 7 to 0xE). Money is
    // `SaveBlock1.money` at 0x490, kept in the clear, and the flag array `SaveBlock1.flags` at 0x1220. There is no
    // `SaveBlock2.encryptionKey`.
    player: {
      badgeFlags: [0x807, 0x808, 0x809, 0x80a, 0x80b, 0x80c, 0x80d, 0x80e],
      moneyOffset: 0x490,
      flagsOffset: 0x1220,
    },
    // pokeruby `struct SaveBlock1`: bagPocket_Items 0x560, KeyItems 0x5B0, PokeBalls 0x600, TMHM 0x640 and
    // Berries 0x740, with BAG_ITEMS_COUNT 20, BAG_KEYITEMS_COUNT 20, BAG_POKEBALLS_COUNT 16, BAG_TMHM_COUNT 64
    // and BAG_BERRIES_COUNT 46. A slot is `struct ItemSlot` { u16 itemId; u16 quantity }.
    bag: {
      pocketOffsets: [0x560, 0x5b0, 0x600, 0x640, 0x740],
      pocketCapacities: [20, 20, 16, 64, 46],
    },
    // pokeruby differs from Emerald in four battle layout values: `gMain.inBattle` is the byte at +0x43D,
    // `struct SideTimer.spikesAmount` is at +6, `gBattleStruct->moneyMultiplier` is at +0x16056 and a
    // `trainer_money.inc` entry is 4 bytes (class, value, 0, 0).
    constants: {
      inBattleOffset: 0x43d,
      sideTimerSpikesOffset: 6,
      moneyMultiplierOffset: 0x16056,
      trainerMoneyEntrySize: 4,
    },
    // pokeruby's `gBaseStats` is 412 entries of 0x1C bytes, the same table as Emerald's `gSpeciesInfo`.
    speciesInfo: { symbol: "gBaseStats", speciesCount: 412 },
    // pokeruby: sizeof(struct Trainer) 40, trainer class names 13 bytes. `gTrainerMoney` is a label with no size,
    // and `data/trainer_money.inc` lists 55 entries of 4 bytes, the last the 0xFF terminator.
    trainerTables: {
      trainers: { symbol: "gTrainers", entrySize: 40 },
      classNames: { symbol: "gTrainerClassNames", entrySize: 13 },
      money: { symbol: "gTrainerMoney", entrySize: 4, count: 55 },
    },
    identify: {
      header: { gameCode: build.gameCode, revision: build.revision },
      // Amendment 036 item 2. `atk93_tryKO` (src/battle_script_commands.c) is 0x2E0 bytes and holds the
      // `gBattleMoves` word at +0x16C (the `_08026CE4` literal). `sPokemonMenuActions` (src/pokemon_menu.c) is
      // 0xC0 bytes of 8-byte entries, and entry 10 at +0x50 holds `gMoveNames[MOVE_CUT]`: 13-byte names and
      // MOVE_CUT 15, so `gMoveNames` + 0xC3.
      signature: [
        {
          at: { symbol: "atk93_tryKO", offset: 0x16c, size: 0x2e0 },
          value: { symbol: "gBattleMoves" },
        },
        {
          at: { symbol: "sPokemonMenuActions", offset: 0x50, size: 0xc0 },
          value: { symbol: "gMoveNames", offset: 0xc3 },
        },
      ],
    },
  };
}

export const definitions: readonly ProfileDefinition[] = [
  {
    id: "emerald-us-1.0",
    name: "Pokémon Emerald (US 1.0)",
    dataFormat: "gen3",
    artVersion: "emerald",
    fixture: "full",
    sha1: {
      commit: "1959b1afccf726b1145d7a07d9c5e678eaea158a",
      file: "rom.sha1",
    },
    noIntro: NO_INTRO_GBA,
    source: {
      repo: "pret/pokeemerald",
      commit: "4a73ce73964859d53a2d21e58db2525e8fa4b31b",
      symbolFile: "pokeemerald.sym",
    },
    addresses: [
      { key: "gPlayerParty", symbol: "gPlayerParty" },
      { key: "gPlayerPartyCount", symbol: "gPlayerPartyCount" },
      { key: "gEnemyParty", symbol: "gEnemyParty" },
      { key: "gEnemyPartyCount", symbol: "gEnemyPartyCount" },
      { key: "gSaveBlock1", symbol: "gSaveBlock1Ptr", pointer: true },
      { key: "gSaveBlock2", symbol: "gSaveBlock2Ptr", pointer: true },
      { key: "gPokemonStorage", symbol: "gPokemonStoragePtr", pointer: true },
      { key: "gBattleTypeFlags", symbol: "gBattleTypeFlags" },
      { key: "gBattleMons", symbol: "gBattleMons" },
      { key: "gBattleStruct", symbol: "gBattleStruct", pointer: true },
      { key: "gBattleResources", symbol: "gBattleResources", pointer: true },
      { key: "gMain", symbol: "gMain" },
      { key: "gBattlerPartyIndexes", symbol: "gBattlerPartyIndexes" },
      { key: "gBattleOutcome", symbol: "gBattleOutcome" },
      { key: "gBattleWeather", symbol: "gBattleWeather" },
      { key: "gBattleResults", symbol: "gBattleResults" },
      { key: "gSideStatuses", symbol: "gSideStatuses" },
      { key: "gSideTimers", symbol: "gSideTimers" },
      { key: "gTrainerBattleOpponent_A", symbol: "gTrainerBattleOpponent_A" },
      { key: "gTrainerBattleOpponent_B", symbol: "gTrainerBattleOpponent_B" },
      { key: "gMapHeader", symbol: "gMapHeader" },
    ],
    // pokeemerald: badge flags are FLAG_BADGE01_GET to FLAG_BADGE08_GET (SYSTEM_FLAGS 0x860 + 7 to 0xE). Money is
    // `SaveBlock1.money` at 0x490, the flag array `SaveBlock1.flags` at 0x1270, and the XOR key
    // `SaveBlock2.encryptionKey` at 0xAC.
    player: {
      badgeFlags: [0x867, 0x868, 0x869, 0x86a, 0x86b, 0x86c, 0x86d, 0x86e],
      moneyOffset: 0x490,
      flagsOffset: 0x1270,
      encryptionKeyOffset: 0xac,
    },
    // pokeemerald `struct SaveBlock1`: bagPocket_Items 0x560, KeyItems 0x5D8, PokeBalls 0x650, TMHM 0x690 and
    // Berries 0x790, with BAG_ITEMS_COUNT 30, BAG_KEYITEMS_COUNT 30, BAG_POKEBALLS_COUNT 16, BAG_TMHM_COUNT 64
    // and BAG_BERRIES_COUNT 46. A slot is `struct ItemSlot` { u16 itemId; u16 quantity }.
    bag: {
      pocketOffsets: [0x560, 0x5d8, 0x650, 0x690, 0x790],
      pocketCapacities: [30, 30, 16, 64, 46],
    },
    // 412 species is the length of `speciesData` in `gen3-en.json`, which a test pins.
    speciesInfo: { symbol: "gSpeciesInfo", speciesCount: 412 },
    // pokeemerald: sizeof(struct Trainer) 40, trainer class names 13 bytes, struct TrainerMoney 2 bytes.
    trainerTables: {
      trainers: { symbol: "gTrainers", entrySize: 40 },
      classNames: { symbol: "gTrainerClassNames", entrySize: 13 },
      money: { symbol: "gTrainerMoneyTable", entrySize: 2 },
    },
    identify: {
      header: { gameCode: "BPEE", revision: 0 },
      signature: GF_SIGNATURE,
    },
  },
  pokefirered({
    id: "firered-us-1.0",
    name: "Pokémon FireRed (US 1.0)",
    gameCode: "BPRE",
    revision: 0,
    sha1File: "firered.sha1",
    symbolFile: "pokefirered.sym",
    fixture: "full",
  }),
  pokefirered({
    id: "firered-us-1.1",
    name: "Pokémon FireRed (US 1.1)",
    gameCode: "BPRE",
    revision: 1,
    sha1File: "firered_rev1.sha1",
    symbolFile: "pokefirered_rev1.sym",
  }),
  pokefirered({
    id: "leafgreen-us-1.0",
    name: "Pokémon LeafGreen (US 1.0)",
    gameCode: "BPGE",
    revision: 0,
    sha1File: "leafgreen.sha1",
    symbolFile: "pokeleafgreen.sym",
  }),
  pokefirered({
    id: "leafgreen-us-1.1",
    name: "Pokémon LeafGreen (US 1.1)",
    gameCode: "BPGE",
    revision: 1,
    sha1File: "leafgreen_rev1.sha1",
    symbolFile: "pokeleafgreen_rev1.sym",
  }),
  pokeruby({
    id: "ruby-us-1.0",
    name: "Pokémon Ruby (US 1.0)",
    gameCode: "AXVE",
    revision: 0,
    sha1File: "ruby.sha1",
    symbolFile: "pokeruby.sym",
  }),
  pokeruby({
    id: "ruby-us-1.1",
    name: "Pokémon Ruby (US 1.1)",
    gameCode: "AXVE",
    revision: 1,
    sha1File: "ruby_rev1.sha1",
    symbolFile: "pokeruby_rev1.sym",
    fixture: "full",
  }),
  pokeruby({
    id: "ruby-us-1.2",
    name: "Pokémon Ruby (US 1.2)",
    gameCode: "AXVE",
    revision: 2,
    sha1File: "ruby_rev2.sha1",
    symbolFile: "pokeruby_rev2.sym",
  }),
  pokeruby({
    id: "sapphire-us-1.0",
    name: "Pokémon Sapphire (US 1.0)",
    gameCode: "AXPE",
    revision: 0,
    sha1File: "sapphire.sha1",
    symbolFile: "pokesapphire.sym",
  }),
  pokeruby({
    id: "sapphire-us-1.1",
    name: "Pokémon Sapphire (US 1.1)",
    gameCode: "AXPE",
    revision: 1,
    sha1File: "sapphire_rev1.sha1",
    symbolFile: "pokesapphire_rev1.sym",
  }),
  pokeruby({
    id: "sapphire-us-1.2",
    name: "Pokémon Sapphire (US 1.2)",
    gameCode: "AXPE",
    revision: 2,
    sha1File: "sapphire_rev2.sha1",
    symbolFile: "pokesapphire_rev2.sym",
  }),
];

/** Revisions the generator skips. The release gate also checks that none of them is a built-in profile. */
export const heldBack: readonly HeldBackDefinition[] = [
  {
    id: "sapphire-de-1.0",
    name: "Pokémon Saphir-Edition (DE 1.0)",
    repo: "pret/pokeruby",
    sha1: {
      commit: "5784633ce4ef7ade1a7f2d2d0c288e3d5e6cdd7f",
      file: "sapphire_de.sha1",
    },
    noIntro: NO_INTRO_GBA,
    reason:
      "pret's SHA-1 for the build is not No-Intro's SHA-1 for the retail ROM, so the signature and the table addresses are both suspect",
  },
];

const GB_NOINTRO = {
  commit: "ebd053693daaf0b355afad39ef9a0d4d0c892f2f",
  file: "metadat/no-intro/Nintendo - Game Boy.dat",
} as const;

const GEN1_PARTY = [
  "wPartyCount",
  "wPartyMons",
  "wPartyMonOT",
  "wPartyMonNicks",
] as const;

/** Every Gen 1 RAM symbol the decoders read, plus the twelve SRAM boxes. */
const GEN1_ADDRESSES = [
  ...GEN1_PARTY,
  "wPlayerName",
  "wPlayerID",
  "wPlayerMoney",
  "wObtainedBadges",
  "wCurMap",
  "wXCoord",
  "wYCoord",
  "wPlayTimeHours",
  "wPlayTimeMinutes",
  "wPlayTimeSeconds",
  "wPlayTimeFrames",
  "wNumBagItems",
  "wBagItems",
  "wCurrentBoxNum",
  "wBoxCount",
  ...Array.from({ length: 12 }, (_, i) => `sBox${i + 1}`),
  "wIsInBattle",
  "wBattleResult",
  "wBattleType",
  "wEnemyMonSpecies2",
  "wTrainerClass",
  "wTrainerNo",
  "wTrainerName",
  "wPlayerMonNumber",
  "wBattleMon",
  "wEnemyMon",
  "wEnemyMonNick",
  "wPlayerMonStatMods",
  "wEnemyMonStatMods",
  "wPlayerBattleStatus3",
  "wEnemyBattleStatus3",
  "wEnemyPartyCount",
  "wEnemyMons",
] as const;

/**
 * One US Gen 1 build. The header checksums are hand-written from public header dumps (Data Crystal
 * and the Game Boy hardware database) and are still to be checked against the owner's ROMs.
 */
function gen1(build: {
  readonly fixture?: "full";
  readonly id: string;
  readonly name: string;
  readonly artVersion: "red-blue" | "yellow";
  readonly repo: "pret/pokered" | "pret/pokeyellow";
  readonly rom: string;
  readonly title: string;
  readonly globalChecksum: number;
}): GbProfileDefinition {
  const pins =
    build.repo === "pret/pokered"
      ? {
          symbols: "c88672bb44df548ac21d7f6651047ffc43fd3750",
          sha1: "fb444ff0ae97dd6f020243b053e8ac42eb5878a5",
        }
      : {
          symbols: "2dcc4b8f9b3819a898ddaa8e03c70321e7fac446",
          sha1: "30b5c7d30456ec4af493b3a4b5d1bb870472b1fa",
        };
  return {
    id: build.id,
    name: build.name,
    dataFormat: "gen1",
    artVersion: build.artVersion,
    fixture: build.fixture ?? "none",
    source: {
      repo: build.repo,
      commit: pins.symbols,
      symbolFile: build.rom.replace(/\.gbc$/, ".sym"),
    },
    sha1: { commit: pins.sha1, file: "roms.sha1", rom: build.rom },
    noIntro: GB_NOINTRO,
    addresses: GEN1_ADDRESSES,
    header: {
      title: build.title,
      maskRomVersion: 0,
      globalChecksum: build.globalChecksum,
    },
  };
}

const GBC_NOINTRO = {
  commit: "ebd053693daaf0b355afad39ef9a0d4d0c892f2f",
  file: "metadat/no-intro/Nintendo - Game Boy Color.dat",
} as const;

const GEN2_ADDRESSES = [
  "wPartyCount",
  "wPartySpecies",
  "wPartyMons",
  "wPartyMonOTs",
  "wPartyMonNicknames",
  "wPlayerName",
  "wPlayerID",
  "wMoney",
  "wJohtoBadges",
  "wKantoBadges",
  "wMapGroup",
  "wMapNumber",
  "wXCoord",
  "wYCoord",
  "wGameTimeHours",
  "wGameTimeMinutes",
  "wGameTimeSeconds",
  "wGameTimeFrames",
  "wNumItems",
  "wItems",
  "wNumKeyItems",
  "wKeyItems",
  "wNumBalls",
  "wBalls",
  "wTMsHMs",
  "wCurBox",
  "wBoxNames",
  "wSavedAtLeastOnce",
  "sBox",
  "sBox1",
  "sBox2",
  "sBox3",
  "sBox4",
  "sBox5",
  "sBox6",
  "sBox7",
  "sBox8",
  "sBox9",
  "sBox10",
  "sBox11",
  "sBox12",
  "sBox13",
  "sBox14",
  "wBattleMode",
  "wBattleResult",
  "wBattleType",
  "wTempEnemyMonSpecies",
  "wOtherTrainerClass",
  "wOtherTrainerID",
  "wOTClassName",
  "wEnemyTrainerItem1",
  "wCurBattleMon",
  "wCurOTMon",
  "wBattleMon",
  "wEnemyMon",
  "wEnemyMonNickname",
  "wPlayerStatLevels",
  "wEnemyStatLevels",
  "wPlayerSubStatus4",
  "wEnemySubStatus4",
  "wPlayerSubStatus5",
  "wEnemySubStatus5",
  "wPlayerScreens",
  "wEnemyScreens",
  "wBattleWeather",
  "wOTPartyCount",
  "wOTPartyMons",
] as const;

/**
 * One US Gen 2 build. The header checksums are hand-written. Gold, Silver and Crystal 1.1 match the
 * owner's ROMs. Crystal 1.0 comes from Data Crystal and no ROM has confirmed it.
 */
function gen2(build: {
  readonly fixture?: "full";
  readonly id: string;
  readonly name: string;
  readonly artVersion: "gold" | "silver" | "crystal";
  readonly rom: string;
  readonly header?: NonNullable<GbProfileDefinition["header"]>;
}): GbProfileDefinition {
  const pins =
    build.artVersion === "crystal"
      ? {
          repo: "pret/pokecrystal",
          symbols: "3b13ca4fa74171364afd6bba61a6e8560212860b",
          sha1: "cd787f948bdf0d9b3ecf63912e98511fe5c96d66",
        }
      : {
          repo: "pret/pokegold",
          symbols: "4b57c3aa3169d7a077f9044d4bbdd1caabc10cc7",
          sha1: "d82abcc4064b6b6718eb6f6cd9b837217815adc3",
        };
  return {
    id: build.id,
    name: build.name,
    dataFormat: "gen2",
    artVersion: build.artVersion,
    fixture: build.fixture ?? "none",
    source: {
      repo: pins.repo,
      commit: pins.symbols,
      symbolFile: build.rom.replace(/\.gbc$/, ".sym"),
    },
    sha1: { commit: pins.sha1, file: "roms.sha1", rom: build.rom },
    noIntro: GBC_NOINTRO,
    addresses: GEN2_ADDRESSES,
    ...(build.header && { header: build.header }),
  };
}

export const gbDefinitions: readonly GbProfileDefinition[] = [
  gen2({
    id: "gold-us-1.0",
    name: "Pok\u00e9mon Gold (US)",
    artVersion: "gold",
    rom: "pokegold.gbc",
    // A Color game's title runs on into its manufacturer code when no NUL ends it first.
    header: {
      title: "POKEMON_GLDAAUE",
      maskRomVersion: 0,
      globalChecksum: 0x682d,
    },
  }),
  gen2({
    id: "silver-us-1.0",
    name: "Pok\u00e9mon Silver (US)",
    artVersion: "silver",
    rom: "pokesilver.gbc",
    header: {
      title: "POKEMON_SLVAAXE",
      maskRomVersion: 0,
      globalChecksum: 0x0dae,
    },
  }),
  gen2({
    id: "crystal-us-1.0",
    name: "Pok\u00e9mon Crystal (US 1.0)",
    artVersion: "crystal",
    rom: "pokecrystal.gbc",
    header: {
      title: "PM_CRYSTAL",
      maskRomVersion: 0,
      globalChecksum: 0x129f,
    },
  }),
  gen2({
    id: "crystal-us-1.1",
    name: "Pok\u00e9mon Crystal (US 1.1)",
    fixture: "full",
    artVersion: "crystal",
    rom: "pokecrystal11.gbc",
    header: {
      title: "PM_CRYSTAL",
      maskRomVersion: 1,
      globalChecksum: 0x18d2,
    },
  }),
  gen1({
    id: "red-us-1.0",
    name: "Pok\u00e9mon Red (US)",
    fixture: "full",
    artVersion: "red-blue",
    repo: "pret/pokered",
    rom: "pokered.gbc",
    title: "POKEMON RED",
    globalChecksum: 0x91e6,
  }),
  gen1({
    id: "blue-us-1.0",
    name: "Pok\u00e9mon Blue (US)",
    artVersion: "red-blue",
    repo: "pret/pokered",
    rom: "pokeblue.gbc",
    title: "POKEMON BLUE",
    globalChecksum: 0x9d0a,
  }),
  gen1({
    id: "yellow-us-1.0",
    name: "Pok\u00e9mon Yellow (US)",
    artVersion: "yellow",
    repo: "pret/pokeyellow",
    rom: "pokeyellow.gbc",
    title: "POKEMON YELLOW",
    globalChecksum: 0x047c,
  }),
];
