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
    locations: {
      base: romHex(OFFSETS.locations),
      firstId: 88,
      count: 3,
      stride: 4,
      name: { kind: "pointer", maxLength: 32 },
    },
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

/** A FireRed-style table of `count` names, which more code points at than the small one. */
function withLocations(count: number) {
  const synthetic = rom();
  const table = 0xc000;
  const text = 0xc400;
  for (let i = 0; i < count; i++) {
    synthetic.writeText(
      text + i * 0x14,
      i === 0 ? "Pallet Town" : `Place ${i}`,
    );
    synthetic.u32(table + i * 4, ROM_BASE + text + i * 0x14);
  }
  synthetic.u32(0x300, ROM_BASE + table);
  synthetic.u32(0x304, ROM_BASE + table);
  return { found: findRomTables(synthetic.rom), base: romHex(table) };
}

test.each([109, 120, 100])(
  "counts a FireRed-style location table of %i entries",
  (count) => {
    const { found, base } = withLocations(count);
    expect(found.fragment.nameTables.locations).toEqual({
      base,
      firstId: 88,
      count,
      stride: 4,
      name: { kind: "pointer", maxLength: 32 },
    });
    const note = found.notes.find((n) => n.startsWith("locations:"));
    expect(note).toContain(`Place ${count - 5}`);
    expect(note).toContain(`Place ${count - 1}`);
    expect(note?.includes("FireRed has 109")).toBe(count !== 109);
  },
);

test("stops a location table at the last map section a byte can name", () => {
  const { found } = withLocations(170);
  expect(found.fragment.nameTables.locations).toMatchObject({ count: 165 });
});

test("prints no firstId for an Emerald-style location table", () => {
  const synthetic = syntheticRom();
  const table = 0xc000;
  // The synthetic ROM's own FireRed-style names would be found first.
  synthetic.rom.fill(0, OFFSETS.locationText, OFFSETS.info);
  for (const [i, town] of ["Littleroot Town", "Oldale Town"].entries()) {
    synthetic.writeText(0xc400 + i * 0x20, town);
    synthetic.u32(table + i * 8 + 4, ROM_BASE + 0xc400 + i * 0x20);
  }
  expect(findRomTables(synthetic.rom).fragment.nameTables.locations).toEqual({
    base: romHex(table),
    count: 2,
    stride: 8,
    nameOffset: 4,
    name: { kind: "pointer", maxLength: 32 },
  });
});
