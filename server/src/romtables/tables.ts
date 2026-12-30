/**
 * Parsing and whole-table validation of the ROM tables a hack profile declares (spec §5.5, §5.6,
 * amendment 016 §4). Each parser returns null when the table fails, so a bad table is discarded whole.
 * `find-rom-tables` and `test:local` run the same checks.
 */
import { Bytes } from "../format/bytes";
import type { Charmap, SpeciesInfo } from "../format/types";
import { createCharmap } from "../reference";
import gen3En from "../reference/data/gen3-en.json";

/** The share of non-empty entries a table needs. Rechecked against a real hack ROM (spec §5.5). */
export const NON_EMPTY_SHARE = 0.9;
export const MAX_NATIONAL_DEX = 1025;
export const SPECIES_INFO_STRIDE = 0x1c;
export const MOVE_STRIDE = 12;
export const EXP_GROUPS = 6;
export const ROM_END = 0x02000000;

export type TableFormat = "gen3" | "cfru";

/** Experience rows hold one u32 per level. */
export const EXP_ROW_LEVELS: Record<TableFormat, number> = {
  gen3: 101,
  cfru: 256,
};

const GEN3_TYPES = new Set(Array.from({ length: 0x12 }, (_, i) => i));
export const TYPE_IDS: Record<TableFormat, ReadonlySet<number>> = {
  gen3: GEN3_TYPES,
  cfru: new Set([...GEN3_TYPES, 0x17]),
};

/** Ability IDs a table may use when `abilities` is `"vanilla"`. */
export const VANILLA_ABILITY_COUNT = gen3En.names.abilities.length;

const TERMINATOR = 0xff;

/**
 * The Gen 3 charmap plus the five glyphs of pret's `{POKEBLOCK}`, which the reference charmap
 * leaves out and hacks still keep in their item names.
 */
const latin: Array<string | null> = [...gen3En.charmap.latin];
for (const [i, glyph] of ["PO", "Ké", "BL", "OC", "K"].entries())
  latin[0x55 + i] = glyph;
export const romCharmap: Charmap = createCharmap({
  latin,
  kana: gen3En.charmap.kana,
});

/** The string at `start`, or null without a terminator inside `length` or with a byte the charmap lacks. */
export function readText(
  bytes: Uint8Array,
  start: number,
  length: number,
): string | null {
  const end = Math.min(start + length, bytes.length);
  for (let i = start; i < end; i++) {
    const byte = bytes[i] as number;
    if (byte === TERMINATOR)
      return romCharmap.decode(new Bytes(bytes.subarray(start, i)));
    if (latin[byte] === null || latin[byte] === undefined) return null;
  }
  return null;
}

const enoughFilled = (filled: number, total: number): boolean =>
  total > 0 && filled / total >= NON_EMPTY_SHARE;

/** Empty entries become null. Null overall when an entry is invalid or too few are filled. */
export function judgeNames(
  names: ReadonlyArray<string | null>,
): Array<string | null> | null {
  if (names.includes(null)) return null;
  const out = names.map((name) => (name === "" ? null : name));
  return enoughFilled(out.filter((n) => n !== null).length, out.length)
    ? out
    : null;
}

export function parseNames(
  bytes: Uint8Array,
  table: {
    readonly count: number;
    readonly stride: number;
    readonly nameOffset: number;
    readonly length: number;
  },
): Array<string | null> | null {
  return judgeNames(
    Array.from({ length: table.count }, (_, i) =>
      readText(bytes, i * table.stride + table.nameOffset, table.length),
    ),
  );
}

export interface RomSpeciesInfo extends SpeciesInfo {
  /** CFRU only. 0 when the species has none. */
  readonly hiddenAbility: number;
}

/**
 * The species-info table, read at `stride` so a caller can show that a wrong stride fails. A null
 * entry in the result is an empty one.
 */
export function parseInfo(
  bytes: Uint8Array,
  format: TableFormat,
  abilityCount: number,
  stride = SPECIES_INFO_STRIDE,
): Array<RomSpeciesInfo | null> | null {
  const count = Math.floor(bytes.length / stride);
  const out: Array<RomSpeciesInfo | null> = [];
  let filled = 0;
  for (let i = 0; i < count; i++) {
    const at = i * stride;
    const e = (offset: number) => bytes[at + offset] ?? 0;
    if (e(0) + e(1) + e(2) + e(3) + e(4) + e(5) === 0) {
      out.push(null);
      continue;
    }
    const info: RomSpeciesInfo = {
      types: [e(6), e(7)],
      genderRatio: e(0x10),
      growthRate: e(0x13),
      abilities: [e(0x16), e(0x17)],
      hiddenAbility: format === "cfru" ? e(0x1a) : 0,
    };
    if (
      info.growthRate >= EXP_GROUPS ||
      info.types.some((type) => !TYPE_IDS[format].has(type)) ||
      [...info.abilities, info.hiddenAbility].some((a) => a >= abilityCount)
    )
      return null;
    if (i > 0) filled++;
    out.push(info);
  }
  return enoughFilled(filled, count - 1) ? out : null;
}

const u16 = (bytes: Uint8Array, at: number) =>
  (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8);

/** Entry `i` is the National Dex number of species `i + 1`, and 0 means none. */
export function parseDex(bytes: Uint8Array): number[] | null {
  const values = Array.from({ length: bytes.length / 2 }, (_, i) =>
    u16(bytes, i * 2),
  );
  if (values.some((v) => v > MAX_NATIONAL_DEX)) return null;
  return enoughFilled(values.filter((v) => v > 0).length, values.length)
    ? values
    : null;
}

export interface ExpTable {
  readonly maxLevel: number;
  /** One row per growth rate, indexed by level. */
  readonly rows: ReadonlyArray<Uint32Array>;
}

export function parseExp(
  bytes: Uint8Array,
  format: TableFormat,
  maxLevel: number,
): ExpTable | null {
  const levels = EXP_ROW_LEVELS[format];
  if (maxLevel >= levels) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rows = Array.from({ length: EXP_GROUPS }, (_, row) =>
    Uint32Array.from({ length: levels }, (_, level) =>
      view.getUint32((row * levels + level) * 4, true),
    ),
  );
  for (const row of rows)
    for (let level = 2; level <= maxLevel; level++)
      if ((row[level] as number) < (row[level - 1] as number)) return null;
  return { maxLevel, rows };
}

/** pokefirered's `GetLevelFromBoxMonExp`, with null above the cap (spec §5.6). */
export function levelIn(
  table: ExpTable,
  growthRate: number,
  experience: number,
): number | null {
  const row = table.rows[growthRate];
  if (!row || experience > (row[table.maxLevel] as number)) return null;
  let level = 1;
  while (level <= table.maxLevel && (row[level] as number) <= experience)
    level++;
  return level - 1 || null;
}

export interface RomMove {
  readonly typeId: number;
  readonly basePp: number;
}

export function parseMoves(
  bytes: Uint8Array,
  format: TableFormat,
): Array<RomMove | null> | null {
  const count = bytes.length / MOVE_STRIDE;
  const out: Array<RomMove | null> = [];
  let filled = 0;
  for (let i = 0; i < count; i++) {
    const typeId = bytes[i * MOVE_STRIDE + 2] ?? 0;
    const basePp = bytes[i * MOVE_STRIDE + 4] ?? 0;
    if (basePp === 0) {
      out.push(null);
      continue;
    }
    if (!TYPE_IDS[format].has(typeId)) return null;
    if (i > 0) filled++;
    out.push({ typeId, basePp });
  }
  return enoughFilled(filled, count - 1) ? out : null;
}
