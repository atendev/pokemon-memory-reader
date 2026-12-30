import { describe, expect, test } from "bun:test";
import { buildGen2Reference, type Gen2Source } from "./gen2-build";

const text: Gen2Source["text"] = {
  charmap: 'charmap "A", $80',
  speciesNames: 'dname "BULBASAUR"\ndname "?????"',
  pokedexConstants: "const_def 1\nconst BULBASAUR",
  moveNames: 'li "POUND"',
  moves: "move POUND, EFFECT_NORMAL_HIT, 40, GRASS, 100, 35, 0",
  moveConstants: "const_def\nconst NO_MOVE\nconst POUND",
  typeConstants:
    "const_def\nconst NORMAL\nconst_next 22\nconst GRASS\nconst POISON",
  itemNames: 'li "#<BSP>BALL"\nli "TERU-SAMA"\nli "?"',
  landmarkConstants:
    "const_def\nconst LANDMARK_SPECIAL\nconst LANDMARK_NEW_BARK\nconst LANDMARK_FAST_SHIP\nconst LANDMARK_AFTER",
  landmarks: [
    "landmark -8, -16, SpecialName",
    "landmark 8, 16, NewBarkName",
    "landmark 24, 32, ShipName",
    'SpecialName: db "SPECIAL@"',
    'NewBarkName: db "NEW BARK<BSP>TOWN@"',
    'ShipName: db "FAST SHIP@"',
  ].join("\n"),
  baseStats: [
    "db BULBASAUR ; 001",
    "db 45, 49",
    "db GRASS, POISON ; type",
    "db GENDER_F12_5 ; gender ratio",
  ].join("\n"),
};

const source = (
  repo: string,
  artKeys: Gen2Source["artKeys"],
  changes: Partial<Gen2Source["text"]> = {},
): Gen2Source => ({
  repo,
  commit: "a".repeat(40),
  files: [],
  artKeys,
  text: { ...text, ...changes },
});

const gold = source("gold", ["gold", "silver"]);
const crystal = source("crystal", ["crystal"]);

describe("Gen 2 reference", () => {
  test("species, moves and their data are indexed by ID", () => {
    const built = buildGen2Reference([gold, crystal]);
    expect(built.names.species).toEqual([null, "BULBASAUR"]);
    expect(built.names.moves).toEqual([null, "POUND"]);
    expect(built.speciesData).toEqual([
      null,
      { genderRatio: 31, types: [22, 23] },
    ]);
    expect(built.moveData).toEqual([null, { type: 22, pp: 35 }]);
  });

  test("items are keyed by art version and placeholder names are null", () => {
    const built = buildGen2Reference([gold, crystal]);
    const names = [null, "POK\u00e9 BALL", null, null];
    expect(built.names.items).toEqual({
      gold: names,
      silver: names,
      crystal: names,
    });
  });

  test("only Crystal gets landmarks, and ID 0 has no name", () => {
    const built = buildGen2Reference([gold, crystal]);
    expect(built.names.locations).toEqual({
      crystal: [null, "NEW BARK TOWN", "FAST SHIP"],
    });
  });

  test("items and landmarks may differ between sources", () => {
    const built = buildGen2Reference([
      gold,
      source("crystal", ["crystal"], { itemNames: 'li "GS BALL"' }),
    ]);
    expect(built.names.items.crystal).toEqual([null, "GS BALL"]);
  });

  test("any other table that differs fails", () => {
    expect(() =>
      buildGen2Reference([
        gold,
        source("crystal", ["crystal"], { moveNames: 'li "CUT"' }),
      ]),
    ).toThrow("moves differs between gold and crystal");
  });

  test("an unknown control code fails", () => {
    expect(() =>
      buildGen2Reference([
        source("crystal", ["crystal"], { itemNames: 'li "<NEW> BALL"' }),
      ]),
    ).toThrow("unknown control code");
  });
});
