import { describe, expect, test } from "bun:test";
import { buildGbReference, type GbFiles, readCharmap } from "./gb-build";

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
};

const source = (repo: string, text: GbFiles) => ({
  repo,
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
    });
    expect(built.dex).toEqual([null, 1, null]);
    expect(built.moveData).toEqual([null, { type: 20, pp: 35 }]);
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
