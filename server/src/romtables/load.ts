/**
 * Loads a profile's ROM tables once after identification (spec §5.5, §5.6). Official profiles
 * declare none and keep reference data. A table that fails leaves its lookups null, with no
 * fallback, because the hack's IDs no longer match the official ones.
 */
import {
  isPointerAddress,
  type MemoryAddress,
  mapPointerValue,
  type ProfileAddress,
} from "@pokemon-memory-reader/internal/memory";
import type { Range, ReadOutcome } from "../adapter/types";
import type { MoveDataLookup, Names, SpeciesDataLookup } from "../format/types";
import type { Log } from "../log";
import type { ReadJob } from "../loop/job";
import type { Profile } from "../profile/schema";
import type { ReferenceData } from "../reference";
import {
  EXP_GROUPS,
  EXP_ROW_LEVELS,
  type ExpTable,
  judgeNames,
  levelIn,
  MOVE_STRIDE,
  parseDex,
  parseExp,
  parseInfo,
  parseMoves,
  parseNames,
  ROM_END,
  type RomMove,
  type RomSpeciesInfo,
  readText,
  SPECIES_INFO_STRIDE,
  type TableFormat,
  VANILLA_ABILITY_COUNT,
} from "./tables";

/** Spec §4.4: the largest single read of a table. */
const CHUNK = 0x10000;
const MAX_RANGES = 512;

export type TableSource = "builtin" | "rom" | "unavailable";

export interface TableSources {
  readonly names: {
    readonly species: TableSource;
    readonly moves: TableSource;
    readonly items: TableSource;
    readonly abilities: TableSource | null;
    readonly locations: TableSource | null;
  };
  readonly speciesData: Readonly<Record<"info" | "dex" | "exp", TableSource>>;
  readonly moveData: TableSource;
}

/** The names and data a loaded game decodes with. */
export interface GameTables {
  readonly names: Names;
  readonly speciesData: SpeciesDataLookup;
  readonly moveData: MoveDataLookup;
  readonly sources: TableSources;
}

/** What was read and passed validation. A declared table that is absent here is unavailable. */
interface Loaded {
  names: Partial<Record<keyof Names, ReadonlyArray<string | null>>>;
  info?: ReadonlyArray<RomSpeciesInfo | null>;
  dex?: readonly number[];
  exp?: ExpTable;
  moves?: ReadonlyArray<RomMove | null>;
}

const NAME_KEYS = [
  "species",
  "moves",
  "items",
  "abilities",
  "locations",
] as const;

/** Whether the profile states any table that lives in ROM. */
export const declaresRomTables = (profile: Profile): boolean =>
  [
    ...NAME_KEYS.map((key) => profile.nameTables?.[key]),
    profile.speciesData?.info,
    profile.speciesData?.dex,
    profile.speciesData?.exp,
    profile.moveData,
  ].some((table) => typeof table === "object" && table !== null);

const declared = <T>(table: T | "vanilla" | null | undefined): T | null =>
  table === "vanilla" || table === null || table === undefined ? null : table;

/** The status sources a profile's declarations and a load result give. */
export function tableSources(
  profile: Profile,
  loaded: Loaded = { names: {} },
): TableSources {
  const source = (table: unknown, got: unknown): TableSource =>
    declared(table) === null
      ? "builtin"
      : got === undefined
        ? "unavailable"
        : "rom";
  const name = (key: keyof Names) =>
    source(profile.nameTables?.[key], loaded.names[key]);
  const { dataFormat, artVersion } = profile;
  const hasMetData = !(
    dataFormat === "gen1" ||
    artVersion === "gold" ||
    artVersion === "silver"
  );
  const hasAbilities = dataFormat === "gen3" || dataFormat === "cfru";
  return {
    names: {
      species: name("species"),
      moves: name("moves"),
      items: name("items"),
      abilities: hasAbilities ? name("abilities") : null,
      locations: hasMetData ? name("locations") : null,
    },
    speciesData: {
      info: source(profile.speciesData?.info, loaded.info),
      dex: source(profile.speciesData?.dex, loaded.dex),
      exp: source(profile.speciesData?.exp, loaded.exp),
    },
    moveData: source(profile.moveData, loaded.moves),
  };
}

function assemble(
  profile: Profile,
  reference: ReferenceData,
  loaded: Loaded,
): GameTables {
  const vanillaNames: Names = {
    ...reference.names,
    items: reference.items(profile.artVersion),
    locations: reference.locations(profile.artVersion),
  };
  const nameLookup = (key: keyof Names, firstId = 0) =>
    declared(profile.nameTables?.[key]) === null
      ? vanillaNames[key]
      : (id: number) => loaded.names[key]?.[id - firstId] ?? null;
  const names: Names = {
    species: nameLookup("species"),
    moves: nameLookup("moves"),
    items: nameLookup("items"),
    abilities: nameLookup("abilities"),
    locations: nameLookup(
      "locations",
      declared(profile.nameTables?.locations)?.firstId,
    ),
  };
  const { speciesData } = reference;
  const info =
    declared(profile.speciesData?.info) === null
      ? speciesData.info
      : (species: number) => loaded.info?.[species] ?? null;
  const dex =
    declared(profile.speciesData?.dex) === null
      ? speciesData.dex
      : (species: number) => loaded.dex?.[species - 1] || null;
  const level =
    declared(profile.speciesData?.exp) === null
      ? speciesData.level
      : (growthRate: number, experience: number) =>
          loaded.exp ? levelIn(loaded.exp, growthRate, experience) : null;
  return {
    names,
    speciesData: { info, dex, level },
    moveData:
      declared(profile.moveData) === null
        ? reference.moveData
        : { move: (id) => loaded.moves?.[id] ?? null },
    sources: tableSources(profile, loaded),
  };
}

/**
 * The tables with every declared ROM table missing: what an adapter with no ROM access gives, and
 * what a fixture replay decodes with, since a fixture holds no ROM (spec §12.2).
 */
export const missingRomTables = (
  profile: Profile,
  reference: ReferenceData,
): GameTables => assemble(profile, reference, { names: {} });

/** A read that timed out, so the whole load is tried again later. */
const RETRY = Symbol("retry");

type Steps<T> = Generator<readonly Range[], T, ReadOutcome>;

function* request(
  ranges: readonly Range[],
): Steps<ReadonlyArray<Uint8Array | null>> {
  const outcome = yield ranges;
  if (outcome.kind === "timeout") throw RETRY;
  return outcome.kind === "data" ? outcome.slices : ranges.map(() => null);
}

/** The ROM offset a table's base names, or null when it doesn't point into cartridge space. */
function* resolve(address: ProfileAddress): Steps<number | null> {
  if (!isPointerAddress(address))
    return address.domain === "rom" ? address.offset : null;
  const [word] = yield* request([
    {
      domain: address.at.domain,
      offset: address.at.offset,
      length: address.width,
    },
  ]);
  if (!word || word.length !== address.width) return null;
  const value = word.reduceRight((sum, byte) => sum * 256 + byte, 0);
  const target: MemoryAddress | null = mapPointerValue("gba", value, null);
  return target?.domain === "rom" ? target.offset + address.offset : null;
}

/** `length` bytes at a table's base, in chunks. Null when any of it can't be read. */
function* readTable(
  base: ProfileAddress,
  length: number,
): Steps<Uint8Array | null> {
  const start = yield* resolve(base);
  if (start === null || start + length > ROM_END) return null;
  const out = new Uint8Array(length);
  for (let at = 0; at < length; at += CHUNK) {
    const size = Math.min(CHUNK, length - at);
    const [bytes] = yield* request([
      { domain: "rom", offset: start + at, length: size },
    ]);
    if (!bytes || bytes.length !== size) return null;
    out.set(bytes, at);
  }
  return out;
}

/** The strings a pointer-kind name table points at, read in a second pass (amendment 016 §4). */
function* readStrings(
  entries: Uint8Array,
  table: { count: number; stride: number; nameOffset: number },
  maxLength: number,
): Steps<Array<string | null> | null> {
  const view = new DataView(entries.buffer, entries.byteOffset);
  const ranges: Range[] = [];
  for (let i = 0; i < table.count; i++) {
    const value = view.getUint32(i * table.stride + table.nameOffset, true);
    const target = mapPointerValue("gba", value, null);
    if (target?.domain !== "rom" || target.offset >= ROM_END) return null;
    ranges.push({
      domain: "rom",
      offset: target.offset,
      length: Math.min(maxLength, ROM_END - target.offset),
    });
  }
  const perRequest = Math.max(
    1,
    Math.min(MAX_RANGES, Math.floor(CHUNK / maxLength)),
  );
  const names: Array<string | null> = [];
  for (let at = 0; at < ranges.length; at += perRequest) {
    const batch = ranges.slice(at, at + perRequest);
    const slices = yield* request(batch);
    for (const [i, range] of batch.entries()) {
      const bytes = slices[i];
      if (!bytes) return null;
      names.push(readText(bytes, 0, range.length));
    }
  }
  return judgeNames(names);
}

function* load(profile: Profile, format: TableFormat, log: Log): Steps<Loaded> {
  const loaded: Loaded = { names: {} };
  const keep = <T>(label: string, value: T | null): T | undefined => {
    if (value === null)
      log.warn(
        `profile ${profile.id}: the ${label} ROM table could not be read or failed its checks, so it is left out`,
      );
    return value ?? undefined;
  };

  for (const key of NAME_KEYS) {
    const table = declared(profile.nameTables?.[key]);
    if (!table) continue;
    const bytes = yield* readTable(table.base, table.count * table.stride);
    const names =
      bytes === null
        ? null
        : table.name.kind === "inline"
          ? parseNames(bytes, { ...table, length: table.name.length })
          : yield* readStrings(bytes, table, table.name.maxLength);
    const kept = keep(`${key} name`, names);
    if (kept) loaded.names[key] = kept;
  }

  const info = declared(profile.speciesData?.info);
  if (info) {
    const bytes = yield* readTable(info.base, info.count * SPECIES_INFO_STRIDE);
    const abilities = declared(profile.nameTables?.abilities);
    loaded.info = keep(
      "species info",
      bytes &&
        parseInfo(bytes, format, abilities?.count ?? VANILLA_ABILITY_COUNT),
    );
  }
  const dex = declared(profile.speciesData?.dex);
  if (dex) {
    const bytes = yield* readTable(dex.base, dex.count * 2);
    loaded.dex = keep("dex", bytes && parseDex(bytes));
  }
  const exp = declared(profile.speciesData?.exp);
  if (exp) {
    const bytes = yield* readTable(
      exp.base,
      EXP_GROUPS * EXP_ROW_LEVELS[format] * 4,
    );
    loaded.exp = keep(
      "experience",
      bytes && parseExp(bytes, format, exp.maxLevel),
    );
  }
  const moves = declared(profile.moveData);
  if (moves) {
    const bytes = yield* readTable(moves.base, moves.count * MOVE_STRIDE);
    loaded.moves = keep("move data", bytes && parseMoves(bytes, format));
  }
  return loaded;
}

/**
 * The job that reads a GBA profile's declared tables. Done with null when a read timed out, so the
 * loop tries again, and otherwise with the tables, the failed ones missing.
 */
export function romTablesJob(
  profile: Profile,
  reference: ReferenceData,
  log: Log,
): ReadJob<GameTables | null> {
  const steps = load(
    profile,
    profile.dataFormat === "cfru" ? "cfru" : "gen3",
    log,
  );
  return {
    step(previous) {
      try {
        const next = previous === null ? steps.next() : steps.next(previous);
        return next.done
          ? { done: assemble(profile, reference, next.value) }
          : { read: next.value };
      } catch (error) {
        if (error === RETRY) return { done: null };
        throw error;
      }
    },
  };
}
