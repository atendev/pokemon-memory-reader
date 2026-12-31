import type { Bytes } from "../format/bytes";
import { levelFromExperience } from "../format/gen3/growth";
import type {
  Charmap,
  CharSet,
  DecodeContext,
  MoveDataLookup,
  Names,
  SpeciesDataLookup,
} from "../format/types";
import type { ArtVersion, DataFormatId } from "../profile/schema";
import gen1En from "./data/gen1-en.json";
import gen2En from "./data/gen2-en.json";
import gen3En from "./data/gen3-en.json";

/** Shipped tables for one data format and language: charmap, names, species data and move data. */
export interface ReferenceData {
  readonly charmap: Charmap;
  readonly names: Omit<Names, "locations" | "items">;
  /** Location names for the profile's `artVersion`. Every ID is null when that art version has no table. */
  locations(artVersion: ArtVersion): Names["locations"];
  /** Item names for the profile's `artVersion`. Every ID is null when that art version has no table. */
  items(artVersion: ArtVersion): Names["items"];
  /** The map to location ID table for the profile's `artVersion`, for a format whose game stores no location. */
  mapSections(artVersion: ArtVersion): DecodeContext<unknown>["mapSection"];
  /** The item ID of each TM and HM pocket entry, for a format that stores the pocket as counts. */
  readonly tmhmItems: readonly number[];
  readonly speciesData: SpeciesDataLookup;
  readonly moveData: MoveDataLookup;
}

const TERMINATOR = 0xff;
/** No saved name holds 0x00, but the zeroed memory at the title screen is nothing else. */
const GB_TERMINATORS = [0x50, 0x00];
const REPLACEMENT = "�";
/** Gen 3 knows National Dex numbers 1-386. The generated rows also number the "?" placeholder species past it. */
const LAST_NATIONAL_DEX = 386;

/** The charmap's `decode` stops at a terminator (0xFF on GBA, 0x50 or 0x00 on Game Boy), at `maxLength` or at the end of the slice. */
export function createCharmap(
  sets: Readonly<Record<CharSet, ReadonlyArray<string | null>>>,
  terminators: readonly number[] = [TERMINATOR],
): Charmap {
  return {
    decode(bytes: Bytes, maxLength = bytes.length, set = "latin") {
      const glyphs = sets[set];
      let text = "";
      for (let i = 0; i < Math.min(maxLength, bytes.length); i++) {
        const byte = bytes.u8(i);
        if (terminators.includes(byte)) break;
        text += glyphs[byte] ?? REPLACEMENT;
      }
      return text;
    },
  };
}

const table =
  (names: ReadonlyArray<string | null>) =>
  (id: number): string | null =>
    names[id] ?? null;

function gen3English(): ReferenceData {
  const data = gen3En;
  const locationTables: Readonly<
    Record<string, ReadonlyArray<string | null> | undefined>
  > = data.names.locations;
  const itemTables: Readonly<
    Record<string, ReadonlyArray<string | null> | undefined>
  > = data.names.items;
  return {
    charmap: createCharmap(data.charmap),
    names: {
      species: table(data.names.species),
      moves: table(data.names.moves),
      abilities: table(data.names.abilities),
    },
    locations: (artVersion) => table(locationTables[artVersion] ?? []),
    items: (artVersion) => table(itemTables[artVersion] ?? []),
    // Gen 3 reads the map section from RAM.
    mapSections: () => () => null,
    tmhmItems: [],
    speciesData: {
      info(species) {
        const row = data.speciesData[species];
        if (!row) return null;
        return {
          genderRatio: row.genderRatio,
          growthRate: row.growthRate,
          abilities: [row.abilities[0] ?? 0, row.abilities[1] ?? 0],
          types: [row.types[0] ?? 0, row.types[1] ?? 0],
        };
      },
      dex(species) {
        const dex = data.speciesData[species]?.dex ?? null;
        return dex !== null && dex <= LAST_NATIONAL_DEX ? dex : null;
      },
      level: levelFromExperience,
    },
    moveData: {
      move(id) {
        const row = data.moveData[id];
        return row ? { typeId: row.type, basePp: row.pp } : null;
      },
    },
  };
}

function gen1English(): ReferenceData {
  const data = gen1En;
  const none = () => null;
  return {
    charmap: createCharmap(
      { latin: data.charmap, kana: data.charmap },
      GB_TERMINATORS,
    ),
    names: {
      species: table(data.names.species),
      moves: table(data.names.moves),
      abilities: none,
    },
    // One table for every art version: the generator fails if the repos disagree.
    locations: () => table(data.names.locations),
    items: () => table(data.names.items),
    mapSections: (artVersion) => {
      const byArt: Readonly<Record<string, readonly number[] | undefined>> =
        data.mapSections;
      const sections = byArt[artVersion] ?? [];
      return (map) => sections[map] ?? null;
    },
    tmhmItems: [],
    speciesData: {
      // A Gen 1 struct stores its own types and level, and the game has no gender or abilities.
      info: none,
      dex: (species) => data.dex[species] ?? null,
      // A party struct and a box struct both store the level.
      level: none,
    },
    moveData: {
      move(id) {
        const row = data.moveData[id];
        return row ? { typeId: row.type, basePp: row.pp } : null;
      },
    },
  };
}

function gen2English(): ReferenceData {
  const data = gen2En;
  const itemTables: Readonly<
    Record<string, ReadonlyArray<string | null> | undefined>
  > = data.names.items;
  const locationTables: Readonly<
    Record<string, ReadonlyArray<string | null> | undefined>
  > = data.names.locations;
  return {
    charmap: createCharmap(
      { latin: data.charmap, kana: data.charmap },
      GB_TERMINATORS,
    ),
    names: {
      species: table(data.names.species),
      moves: table(data.names.moves),
      abilities: () => null,
    },
    locations: (artVersion) => table(locationTables[artVersion] ?? []),
    items: (artVersion) => table(itemTables[artVersion] ?? []),
    mapSections: (artVersion) => {
      const byArt: Readonly<
        Record<
          string,
          ReadonlyArray<ReadonlyArray<number | null> | null> | undefined
        >
      > = data.mapSections;
      const groups = byArt[artVersion] ?? [];
      return (map, group = 0) => groups[group]?.[map] ?? null;
    },
    tmhmItems: data.tmhm,
    speciesData: {
      // A party struct stores its level, and Gen 2 has no abilities, so the other facts are unused.
      info(species) {
        const row = data.speciesData[species];
        if (!row) return null;
        return {
          genderRatio: row.genderRatio,
          growthRate: 0,
          abilities: [0, 0],
          types: [row.types[0] ?? 0, row.types[1] ?? 0],
        };
      },
      // The internal species ID is the National Dex number.
      dex: (species) => (data.speciesData[species] ? species : null),
      // A party struct and a box struct both store the level.
      level: () => null,
    },
    moveData: {
      move(id) {
        const row = data.moveData[id];
        return row ? { typeId: row.type, basePp: row.pp } : null;
      },
    },
  };
}

/** null when v2.0 ships no table for that pair. */
export function referenceData(
  format: DataFormatId,
  language: string,
): ReferenceData | null {
  if (format === "gen1" && language === "en") return gen1English();
  if (format === "gen2" && language === "en") return gen2English();
  // CFRU keeps Gen 3's charmap, and a profile takes "vanilla" tables from Gen 3's data.
  if ((format === "gen3" || format === "cfru") && language === "en")
    return gen3English();
  return null;
}
