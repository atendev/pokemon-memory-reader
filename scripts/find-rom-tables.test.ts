import { expect, test } from "bun:test";
import {
  OFFSETS,
  ROM_BASE,
  romHex,
  SPECIES,
  syntheticRom,
} from "../server/test/support/synthetic-rom";
import { findRomTables } from "./find-rom-tables";

/** The synthetic ROM with a pointer to each table, as a game's code would hold. */
function rom() {
  const synthetic = syntheticRom();
  for (const [i, at] of Object.values(OFFSETS).entries())
    synthetic.u32(0x200 + i * 4, ROM_BASE + at);
  return synthetic;
}

test("prints the fragment for the tables it finds", () => {
  const { fragment, notes } = findRomTables(rom().rom);
  expect(fragment.nameTables).toMatchObject({
    species: {
      base: romHex(OFFSETS.species),
      stride: 11,
      name: { kind: "inline", length: 11 },
    },
    moves: { base: romHex(OFFSETS.moves), stride: 13 },
    items: { base: romHex(OFFSETS.items), stride: 44, name: { length: 14 } },
    abilities: { base: romHex(OFFSETS.abilities), stride: 17 },
    locations: "vanilla",
  });
  expect(fragment.speciesData).toEqual({
    info: { base: romHex(OFFSETS.info), count: SPECIES },
    dex: { base: romHex(OFFSETS.dex), count: SPECIES - 1 },
    exp: { base: romHex(OFFSETS.exp), maxLevel: 100 },
  });
  expect(fragment.moveData).toMatchObject({ base: romHex(OFFSETS.moveData) });
  expect(notes).toContain("info: measured stride 0x1c");
});

test("refuses a CFRU speciesData fragment at another stride", () => {
  const synthetic = rom();
  const ivysaur = OFFSETS.info + 2 * 0x1c;
  const entry = synthetic.rom.slice(ivysaur, ivysaur + 0x1c);
  synthetic.rom.fill(0, ivysaur, ivysaur + 0x1c);
  synthetic.rom.set(entry, ivysaur + 2);
  const { fragment } = findRomTables(synthetic.rom);
  expect(fragment.speciesData).toEqual({});
});

test("reports the stride as unmeasured when Ivysaur was edited", () => {
  const synthetic = rom();
  synthetic.rom[OFFSETS.info + 2 * 0x1c] = 99;
  const { notes } = findRomTables(synthetic.rom);
  expect(notes.join("\n")).toContain("stride unmeasured");
});

test("reads trainer tables from FireRed's pointer words", () => {
  const big = syntheticRom(0x120000);
  big.u32(0xfc00, ROM_BASE + OFFSETS.trainers);
  big.u32(0x11b4b4, ROM_BASE + OFFSETS.classNames);
  big.u32(0x259cc, ROM_BASE + OFFSETS.money);
  // Row 0 is empty, rows 1 and 2 are trainers, and row 3's party pointer isn't in ROM.
  big.writeText(OFFSETS.trainers + 4, "");
  for (const row of [1, 2]) {
    const at = OFFSETS.trainers + row * 0x28;
    big.writeText(at + 4, `Trainer ${row}`);
    big.rom[at + 0x20] = 1;
    big.u32(at + 0x24, ROM_BASE + OFFSETS.money);
  }
  big.writeText(OFFSETS.trainers + 3 * 0x28 + 4, "Bad");
  big.rom[OFFSETS.trainers + 3 * 0x28 + 0x20] = 1;
  big.rom[OFFSETS.money + 4] = 0xff;
  expect(findRomTables(big.rom).fragment.trainerTables).toEqual({
    trainers: { base: romHex(OFFSETS.trainers), count: 3 },
    classNames: { base: romHex(OFFSETS.classNames), count: 107 },
    money: { base: romHex(OFFSETS.money), count: 4 },
  });
});
