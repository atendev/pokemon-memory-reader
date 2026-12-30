import { describe, expect, test } from "bun:test";
import {
  buildGbReference,
  type GbFiles,
  type GbSource,
  readCharmap,
} from "./gb-build";

const files: GbFiles = {
  charmap: [
    'charmap "@", $50 ; terminator',
    'charmap "A", $80',
    'charmap "<PK>", $e1',
    'charmap "▲", $ed',
    'charmap "<ED>", $f0',
    'charmap "▶", $ed',
    'charmap "¥", $f0',
  ].join("\n"),
  speciesNames: 'dname "RHYDON"\ndname "MISSINGNO."',
  dexOrder: "db DEX_RHYDON\ndb 0 ; MISSINGNO.",
  pokedexConstants: "const_def 1\nconst DEX_RHYDON",
  moveNames: 'li "POUND"',
  moves: "move POUND, NO_ADDITIONAL_EFFECT, 40, FIRE, 100, 35",
  moveConstants: "const_def\nconst NO_MOVE\nconst POUND",
  typeConstants: "const_def\nconst NORMAL\nconst_next 20\nconst FIRE ; $14",
  itemNames: 'li "MASTER BALL"',
  itemConstants: [
    "MACRO add_hm",
    "const HM_\\1",
    "ENDM",
    "const_def",
    "const NO_ITEM",
    "const MASTER_BALL",
    "const_next 4",
    "add_hm CUT",
    "add_tm MEGA_PUNCH",
  ].join("\n"),
  mapConstants: [
    "map_const PALLET_TOWN, 9, 10",
    "map_const ROUTE_1, 18, 10",
    "map_const REDS_HOUSE, 4, 4",
    "map_const BLUES_HOUSE, 4, 4",
    "end_indoor_group PALLET_HOUSES",
  ].join("\n"),
  townMapEntries: [
    "outdoor_map  2, 11, PalletTownName",
    "outdoor_map  2, 10, Route1Name",
    "indoor_map PALLET_HOUSES, 2, 11, PalletTownName",
  ].join("\n"),
  townMapNames: [
    'PalletTownName: db "PALLET TOWN@"',
    'Route1Name: db "ROUTE 1@"',
    'TowerName: db "#MON TOWER@"',
  ].join("\n"),
};

const source = (
  repo: string,
  text: GbFiles,
  artKey: GbSource["artKey"] = "red-blue",
) => ({
  repo,
  artKey,
  commit: "a".repeat(40),
  files: [],
  text,
});

describe("Gen 1 reference", () => {
  test("tables are indexed by the game's internal IDs", () => {
    const built = buildGbReference([source("red", files)]);
    expect(built.names).toEqual({
      species: [null, "RHYDON", "MISSINGNO."],
      moves: [null, "POUND"],
      items: [null, "MASTER BALL", null, null, "HM01", "TM01"],
      locations: ["PALLET TOWN", "ROUTE 1", "POKéMON TOWER"],
    });
    expect(built.dex).toEqual([null, 1, null]);
    expect(built.moveData).toEqual([null, { type: 20, pp: 35 }]);
  });

  test("an indoor map takes its group's town map entry, per art version", () => {
    const built = buildGbReference([
      source("red", files),
      source("yellow", files, "yellow"),
    ]);
    expect(built.mapSections).toEqual({
      "red-blue": [0, 1, 0, 0],
      yellow: [0, 1, 0, 0],
    });
  });

  test("the charmap keeps each byte's first printable glyph", () => {
    const map = readCharmap(files.charmap);
    expect([
      map[0x50],
      map[0x80],
      map[0xe1],
      map[0xed],
      map[0xf0],
      map[0x5d],
    ]).toEqual([null, "A", "PK", "▶", "¥", "TRAINER"]);
  });

  test("sources that disagree fail", () => {
    expect(() =>
      buildGbReference([
        source("red", files),
        source("yellow", { ...files, moveNames: 'li "CUT"' }),
      ]),
    ).toThrow("names differs between red and yellow");
  });
});
