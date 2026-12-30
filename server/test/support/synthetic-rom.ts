/**
 * A small made-up GBA ROM holding CFRU-shaped tables, plus the profile blocks that point at them.
 * No byte of it comes from a game.
 */
import gen3En from "../../src/reference/data/gen3-en.json";

const codes = new Map(
  gen3En.charmap.latin.flatMap((glyph, code) =>
    glyph !== null && glyph.length === 1 ? [[glyph, code] as const] : [],
  ),
);

export const ROM_BASE = 0x08000000;

export const romHex = (offset: number) =>
  `0x${(ROM_BASE + offset).toString(16).padStart(8, "0")}`;

export const OFFSETS = {
  species: 0x1000,
  moves: 0x1800,
  items: 0x2000,
  abilities: 0x3000,
  locations: 0x3800,
  locationText: 0x3900,
  info: 0x4000,
  dex: 0x5000,
  exp: 0x6000,
  moveData: 0x8000,
  trainers: 0x9000,
  classNames: 0xa000,
  money: 0xb000,
} as const;

export const SPECIES = 20;
export const MOVES = 12;
export const ITEMS = 10;
export const ABILITIES = 8;

const SPECIES_NAMES = ["?", "Bulbasaur", "Ivysaur"];
const MOVE_NAMES = ["-", "Pound", "Karate Chop"];
const ITEM_NAMES = ["????????", "Master Ball", "Ultra Ball"];
const ABILITY_NAMES = ["-------", "Stench", "Drizzle"];

export const filled = (names: readonly string[], count: number, stem: string) =>
  Array.from({ length: count }, (_, i) => names[i] ?? `${stem} ${i}`);

/** Bulbasaur and Ivysaur's stats and types, the two entries `find-rom-tables` looks for. */
const BULBASAUR = [45, 49, 49, 45, 65, 65, 12, 3];
const IVYSAUR = [60, 62, 63, 60, 80, 80, 12, 3];

export interface SyntheticRom {
  readonly rom: Uint8Array;
  writeText(at: number, text: string): void;
  u16(at: number, value: number): void;
  u32(at: number, value: number): void;
}

export function syntheticRom(size = 0x10000): SyntheticRom {
  const rom = new Uint8Array(size);
  const view = new DataView(rom.buffer);
  const out: SyntheticRom = {
    rom,
    writeText(at, text) {
      rom.set([...[...text].map((c) => codes.get(c) as number), 0xff], at);
    },
    u16: (at, value) => view.setUint16(at, value, true),
    u32: (at, value) => view.setUint32(at, value, true),
  };

  const names = (at: number, stride: number, list: readonly string[]) => {
    for (const [i, name] of list.entries())
      out.writeText(at + i * stride, name);
  };
  names(OFFSETS.species, 11, filled(SPECIES_NAMES, SPECIES, "Mon"));
  names(OFFSETS.moves, 13, filled(MOVE_NAMES, MOVES, "Move"));
  names(OFFSETS.items, 44, filled(ITEM_NAMES, ITEMS, "Item"));
  names(OFFSETS.abilities, 17, filled(ABILITY_NAMES, ABILITIES, "Trait"));

  for (let i = 1; i < SPECIES; i++) {
    const at = OFFSETS.info + i * 0x1c;
    rom.set(
      i === 1 ? BULBASAUR : i === 2 ? IVYSAUR : [50, 50, 50, 50, 50, 50, 0, 23],
      at,
    );
    rom[at + 0x10] = 31;
    rom[at + 0x13] = 3;
    rom[at + 0x16] = 1;
    rom[at + 0x17] = 2;
    rom[at + 0x1a] = 3;
  }
  for (let i = 0; i < SPECIES - 1; i++) out.u16(OFFSETS.dex + i * 2, i + 1);
  for (let row = 0; row < 6; row++)
    for (let level = 2; level < 256; level++)
      out.u32(OFFSETS.exp + (row * 256 + level) * 4, level ** 3);
  // Medium Fast starts 0, 1, 8, so level 1 costs 1.
  for (let row = 0; row < 6; row++)
    out.u32(OFFSETS.exp + (row * 256 + 1) * 4, 1);

  rom.set([0, 40, 0, 100, 35], OFFSETS.moveData + 12);
  for (let i = 2; i < MOVES; i++)
    rom.set([0, 50, 1, 100, 25], OFFSETS.moveData + i * 12);

  const towns = ["Pallet Town", "Viridian City", "Pewter City"];
  for (const [i, town] of towns.entries()) {
    out.writeText(OFFSETS.locationText + i * 0x20, town);
    out.u32(
      OFFSETS.locations + i * 4,
      ROM_BASE + OFFSETS.locationText + i * 0x20,
    );
  }
  return out;
}

const table = (at: number, count: number, stride: number, length: number) => ({
  base: romHex(at),
  count,
  stride,
  name: { kind: "inline", length },
});

/** A user hack profile over the synthetic ROM's tables. */
export function syntheticProfile(overrides: Record<string, unknown> = {}) {
  return {
    id: "synthetic-hack",
    kind: "hack",
    name: "Synthetic Hack",
    extends: "radical-red-4.1",
    identify: { crc32: ["00000001"] },
    nameTables: {
      species: table(OFFSETS.species, SPECIES, 11, 11),
      moves: table(OFFSETS.moves, MOVES, 13, 13),
      items: table(OFFSETS.items, ITEMS, 44, 14),
      abilities: table(OFFSETS.abilities, ABILITIES, 17, 17),
      locations: {
        base: romHex(OFFSETS.locations),
        count: 3,
        stride: 4,
        name: { kind: "pointer", maxLength: 32 },
      },
    },
    speciesData: {
      info: { base: romHex(OFFSETS.info), count: SPECIES },
      dex: { base: romHex(OFFSETS.dex), count: SPECIES - 1 },
      exp: { base: romHex(OFFSETS.exp), maxLevel: 100 },
    },
    moveData: { base: romHex(OFFSETS.moveData), count: MOVES },
    ...overrides,
  };
}
