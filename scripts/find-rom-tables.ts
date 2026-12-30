/**
 * Finds a hack's name, species, move and trainer tables in a local ROM and prints a profile
 * fragment to review (spec §5.5, §5.6, amendment 143 part 9). It only reads the ROM.
 *
 * Usage: bun scripts/find-rom-tables.ts <rom.gba>
 */
import { readFile } from "node:fs/promises";
import gen3En from "../server/src/reference/data/gen3-en.json";
import {
  EXP_ROW_LEVELS,
  MAX_NATIONAL_DEX,
  readText,
  SPECIES_INFO_STRIDE,
  type TableFormat,
} from "../server/src/romtables/tables";

const ROM_BASE = 0x08000000;
/** The furthest the second entry of a table may sit from the first. */
const MAX_STRIDE = 0x40;
/** CFRU's `NUM_TRAINER_CLASSES`. Not measured (amendment 143 part 9). */
const TRAINER_CLASSES = 107;
const TRAINER_SIZE = 0x28;
const TRAINER_NAME = { offset: 4, length: 12 } as const;
const CLASS_NAME_SIZE = 13;
/** A money row is a class and a value padded to four bytes. Profiles count the table in halves of it. */
const MONEY_ROW = 4;
const MONEY_ENTRY = 2;
const MONEY_CAP = 256;
const ITEM_NAME_LENGTH = 14;
/** FireRed's location names start at this map section, and it has this many (amendment 154). */
const FIRERED_FIRST_SECTION = 88;
const FIRERED_SECTIONS = 109;
/** Met locations from here up are special values, not map sections. */
const SPECIAL_SECTIONS = 0xfd;

const codes = new Map(
  gen3En.charmap.latin.flatMap((glyph, code) =>
    glyph !== null && glyph.length === 1 ? [[glyph, code] as const] : [],
  ),
);
const encode = (text: string): number[] =>
  [...text].map((c) => codes.get(c) as number);

export interface Fragment {
  nameTables: Record<string, unknown>;
  speciesData: Record<string, unknown>;
  moveData?: unknown;
  trainerTables: Record<string, unknown>;
}

export interface Found {
  readonly fragment: Fragment;
  /** What the owner reviews beside the fragment. */
  readonly notes: readonly string[];
}

const hex = (offset: number) =>
  `0x${(offset + ROM_BASE).toString(16).padStart(8, "0")}`;

export function findRomTables(rom: Uint8Array): Found {
  const data = Buffer.from(rom.buffer, rom.byteOffset, rom.byteLength);
  const notes: string[] = [];
  const u32 = (at: number) => data.readUInt32LE(at);
  const inRom = (value: number) =>
    value >= ROM_BASE && value - ROM_BASE < data.length;

  const references = new Map<number, number>();
  for (let at = 0; at + 4 <= data.length; at += 4) {
    const value = u32(at);
    if (inRom(value)) references.set(value, (references.get(value) ?? 0) + 1);
  }

  function* occurrences(bytes: readonly number[]): Generator<number> {
    const needle = Buffer.from(bytes);
    for (
      let at = data.indexOf(needle);
      at >= 0;
      at = data.indexOf(needle, at + 1)
    )
      yield at;
  }

  /** The candidate whose base the ROM's own code points at most, since unused vanilla copies stay behind. */
  const mostReferenced = <T extends { base: number }>(
    candidates: readonly T[],
  ): T | undefined =>
    [...candidates].sort(
      (a, b) =>
        (references.get(b.base + ROM_BASE) ?? 0) -
        (references.get(a.base + ROM_BASE) ?? 0),
    )[0];

  const next = (bytes: readonly number[], after: number): number | null => {
    const at = data.indexOf(Buffer.from(bytes), after + 1);
    return at >= 0 && at - after <= MAX_STRIDE ? at : null;
  };

  function nameTable(
    key: string,
    first: string,
    second: string,
    length?: number,
  ) {
    const candidates: Array<{ base: number; stride: number }> = [];
    for (const form of [(s: string) => s, (s: string) => s.toUpperCase()]) {
      const one = [...encode(form(first)), 0xff];
      const two = [...encode(form(second)), 0xff];
      for (const at of occurrences(one)) {
        const following = next(two, at);
        if (following === null) continue;
        const stride = following - at;
        if (at >= stride) candidates.push({ base: at - stride, stride });
      }
    }
    const table = mostReferenced(candidates);
    if (!table) {
      notes.push(`${key}: no name table found`);
      return null;
    }
    const nameLength = length ?? table.stride;
    const name = (i: number) =>
      readText(data, table.base + i * table.stride, nameLength);
    let count = 0;
    while (
      table.base + (count + 1) * table.stride <= data.length &&
      name(count) !== null
    )
      count++;
    notes.push(
      `${key}: ${count} names, ending ${Array.from(
        { length: Math.min(5, count) },
        (_, i) => name(count - Math.min(5, count) + i),
      ).join(", ")}`,
    );
    return {
      count,
      profile: {
        base: hex(table.base),
        count,
        stride: table.stride,
        name: { kind: "inline", length: nameLength },
      },
    };
  }

  /** The `exp` table by its Medium Fast row, with the format its row length shows. */
  function expTable(): { base: number; format: TableFormat } | null {
    const mediumFast = [0, 1, 8, 27, 64, 125].flatMap((n) => [n, 0, 0, 0]);
    const candidates: Array<{ base: number; format: TableFormat }> = [];
    for (const base of occurrences(mediumFast))
      for (const format of ["cfru", "gen3"] as const) {
        const second = base + EXP_ROW_LEVELS[format] * 4;
        if (
          second + 8 <= data.length &&
          u32(second) === 0 &&
          u32(second + 4) === 1
        )
          candidates.push({ base, format });
      }
    return mostReferenced(candidates) ?? null;
  }

  function infoTable() {
    const bulbasaur = [45, 49, 49, 45, 65, 65, 12, 3];
    const ivysaur = [60, 62, 63, 60, 80, 80, 12, 3];
    const candidates: Array<{ base: number; stride: number | null }> = [];
    for (const at of occurrences(bulbasaur)) {
      const following = next(ivysaur, at);
      const stride = following === null ? null : following - at;
      const base = at - (stride ?? SPECIES_INFO_STRIDE);
      if (base >= 0) candidates.push({ base, stride });
    }
    return mostReferenced(candidates) ?? null;
  }

  const species = nameTable("species", "Bulbasaur", "Ivysaur");
  const moves = nameTable("moves", "Pound", "Karate Chop");
  const items = nameTable(
    "items",
    "Master Ball",
    "Ultra Ball",
    ITEM_NAME_LENGTH,
  );
  const abilities = nameTable("abilities", "Stench", "Drizzle");

  const exp = expTable();
  const format = exp?.format ?? "gen3";
  if (!exp) notes.push("exp: no experience table found");

  const speciesData: Record<string, unknown> = {};
  const info = infoTable();
  if (!info) notes.push("info: no species table found");
  else if (info.stride === null)
    notes.push(
      `info: stride unmeasured, the hack edited Ivysaur. Assumed 0x1c for the table at ${hex(info.base)}`,
    );
  else notes.push(`info: measured stride 0x${info.stride.toString(16)}`);
  const otherStride =
    info?.stride != null && info.stride !== SPECIES_INFO_STRIDE;
  if (otherStride && format === "cfru")
    notes.push(
      "info: not a CFRU layout, so no speciesData fragment is printed",
    );
  else {
    if (info && species && !otherStride)
      speciesData.info = { base: hex(info.base), count: species.count };

    /** How many entries from `base` are National Dex numbers, up to one per species after species 0. */
    const dexLength = (base: number, last: number) => {
      let count = 0;
      while (
        count < last &&
        data.readUInt16LE(base + count * 2) <= MAX_NATIONAL_DEX
      )
        count++;
      return count;
    };
    const last = species ? species.count - 1 : 0;
    /** Kanto in order, which every National Dex table opens with. */
    const opening = Array.from({ length: Math.min(151, last) }, (_, i) => [
      i + 1,
      0,
    ]).flat();
    const candidates = [...occurrences(opening)].map((base) => ({ base }));
    // A table of one generation opens the same way and ends early.
    const whole = candidates.filter((c) => dexLength(c.base, last) === last);
    const dex = mostReferenced(whole.length > 0 ? whole : candidates);
    if (dex && species) {
      speciesData.dex = {
        base: hex(dex.base),
        count: dexLength(dex.base, last),
      };
    } else notes.push("dex: no National Dex table found");

    if (exp) {
      speciesData.exp = { base: hex(exp.base), maxLevel: 100 };
      notes.push("exp: maxLevel 100 is assumed. Set the hack's level cap");
    }
  }

  // Pound: power 40, Normal, accuracy 100, 35 PP, after its effect byte.
  const move = mostReferenced(
    [...occurrences([40, 0, 100, 35])]
      .filter((at) => at >= 13)
      .map((at) => ({ base: at - 13 })),
  );
  if (!move) notes.push("moveData: no move table found");

  /** The names a pointer table holds, up to the first entry that isn't a readable string in ROM. */
  function pointedNames(
    base: number,
    stride: number,
    nameOffset: number,
    limit: number,
  ): string[] {
    const names: string[] = [];
    while (
      names.length < limit &&
      base + (names.length + 1) * stride <= data.length
    ) {
      const value = u32(base + names.length * stride + nameOffset);
      const name = inRom(value) ? readText(data, value - ROM_BASE, 32) : null;
      if (name === null) break;
      names.push(name);
    }
    return names;
  }

  let locations: unknown;
  for (const [first, stride, nameOffset, firstId] of [
    ["Pallet Town", 4, 0, FIRERED_FIRST_SECTION],
    ["PALLET TOWN", 4, 0, FIRERED_FIRST_SECTION],
    ["Littleroot Town", 8, 4, 0],
    ["LITTLEROOT TOWN", 8, 4, 0],
  ] as const) {
    const pointers: Array<{ base: number }> = [];
    for (const at of occurrences([...encode(first), 0xff])) {
      const value = Buffer.alloc(4);
      value.writeUInt32LE(at + ROM_BASE);
      for (const ref of occurrences([...value]))
        if (ref >= nameOffset && ref % 4 === 0)
          pointers.push({ base: ref - nameOffset });
    }
    const table = mostReferenced(pointers);
    if (!table) continue;
    const names = pointedNames(
      table.base,
      stride,
      nameOffset,
      SPECIAL_SECTIONS - firstId,
    );
    const { length } = names;
    const fireRed = firstId === FIRERED_FIRST_SECTION;
    locations = {
      base: hex(table.base),
      ...(fireRed && { firstId }),
      count: length,
      stride,
      ...(!fireRed && { nameOffset }),
      name: { kind: "pointer", maxLength: 32 },
    };
    notes.push(
      `locations: ${length} names, ending ${names.slice(-5).join(", ")}${
        fireRed && length !== FIRERED_SECTIONS
          ? `. FireRed has ${FIRERED_SECTIONS}, so the hack changed the table's length or the walk stopped in the wrong place`
          : ""
      }`,
    );
    break;
  }
  if (locations === undefined) notes.push("locations: no name table found");

  const fragment: Fragment = {
    nameTables: {
      ...(species && { species: species.profile }),
      ...(moves && { moves: moves.profile }),
      ...(items && { items: items.profile }),
      ...(abilities && { abilities: abilities.profile }),
      ...(locations !== undefined && { locations }),
    },
    speciesData,
    ...(move &&
      moves && { moveData: { base: hex(move.base), count: moves.count } }),
    trainerTables: trainerTables(data, notes),
  };
  return { fragment, notes };
}

/** Bases come from the pointer words FireRed's code loads them with (amendment 143 part 9). */
function trainerTables(data: Buffer, notes: string[]): Record<string, unknown> {
  const target = (word: number): number | null => {
    if (word + 4 > data.length) return null;
    const at = data.readUInt32LE(word) - ROM_BASE;
    return at >= 0 && at < data.length ? at : null;
  };
  const tables: Record<string, unknown> = {};

  const trainers = target(0xfc00);
  if (trainers === null) notes.push("trainers: no pointer at 0x0800fc00");
  else {
    const names: Array<string> = [];
    let kept = 0;
    let rejected = "the ROM ends";
    for (let i = 0; trainers + (i + 1) * TRAINER_SIZE <= data.length; i++) {
      const at = trainers + i * TRAINER_SIZE;
      const name = readText(
        data,
        at + TRAINER_NAME.offset,
        TRAINER_NAME.length,
      );
      const size = data[at + 0x20] as number;
      const party = data.readUInt32LE(at + 0x24);
      const empty = size === 0 && party === 0;
      const reason =
        name === null
          ? "an unterminated name"
          : size > 6
            ? `a party of ${size}`
            : !empty && (party < ROM_BASE || party - ROM_BASE >= data.length)
              ? "a party pointer outside ROM"
              : null;
      if (reason !== null) {
        rejected = `row ${i}: ${reason}`;
        break;
      }
      names.push(name as string);
      if (!empty) kept = i + 1;
    }
    tables.trainers = { base: hex(trainers), count: kept };
    notes.push(
      `trainers: ${kept} rows, ending ${names.slice(Math.max(0, kept - 5), kept).join(", ")}. First rejected ${rejected}`,
    );
  }

  const classNames = target(0x11b4b4);
  if (classNames === null) notes.push("classNames: no pointer at 0x0811b4b4");
  else {
    tables.classNames = { base: hex(classNames), count: TRAINER_CLASSES };
    notes.push(
      `classNames: ${TRAINER_CLASSES} assumed, ending ${Array.from(
        { length: 5 },
        (_, i) =>
          readText(
            data,
            classNames + (TRAINER_CLASSES - 5 + i) * CLASS_NAME_SIZE,
            CLASS_NAME_SIZE,
          ),
      ).join(", ")}`,
    );
  }

  const money = target(0x259cc);
  if (money === null) notes.push("money: no pointer at 0x080259cc");
  else {
    let row = 0;
    while (row < MONEY_CAP && data[money + row * MONEY_ROW] !== 0xff) row++;
    if (row === MONEY_CAP) notes.push("money: no 0xff row found");
    else
      tables.money = {
        base: hex(money),
        count: ((row + 1) * MONEY_ROW) / MONEY_ENTRY,
      };
  }
  return tables;
}

if (import.meta.main) {
  const [path] = process.argv.slice(2);
  if (path === undefined) {
    console.error("Usage: bun scripts/find-rom-tables.ts <rom.gba>");
    process.exit(2);
  }
  const { fragment, notes } = findRomTables(await readFile(path));
  console.log(JSON.stringify(fragment, null, 2));
  for (const note of notes) console.error(note);
}
