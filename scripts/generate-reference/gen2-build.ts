/** The Gen 2 reference file, read from pokegold and pokecrystal. */
import { matches, need, readCharmap, readConsts } from "./gb-build";
import type { Gen2Role, Gen2SourceDefinition } from "./gb-definition";

export interface Gen2Source {
  readonly repo: string;
  readonly commit: string;
  readonly artKeys: Gen2SourceDefinition["artKeys"];
  readonly files: readonly string[];
  /** `baseStats` holds every included base stats file, joined in include order. */
  readonly text: Readonly<Record<Gen2Role, string>>;
}

type ByArt = Readonly<Record<string, ReadonlyArray<string | null>>>;
type SpeciesRow = { genderRatio: number; types: [number, number] };

export interface Gen2ReferenceFile {
  readonly dataFormat: "gen2";
  readonly language: "en";
  readonly provenance: ReadonlyArray<{
    readonly repo: string;
    readonly commit: string;
    readonly files: readonly string[];
  }>;
  readonly charmap: ReadonlyArray<string | null>;
  /** Index is the game's ID. Index 0 is null. Items and locations are keyed by art version. */
  readonly names: {
    readonly species: ReadonlyArray<string | null>;
    readonly moves: ReadonlyArray<string | null>;
    readonly items: ByArt;
    readonly locations: ByArt;
  };
  readonly speciesData: ReadonlyArray<SpeciesRow | null>;
  /** The item ID of each `wTMsHMs` entry: TM01-TM50, then HM01-HM07. */
  readonly tmhm: readonly number[];
  /** Landmark by map group, then map number, keyed by art version. Both count from 1. */
  readonly mapSections: Readonly<
    Record<string, ReadonlyArray<ReadonlyArray<number | null> | null>>
  >;
  readonly moveData: ReadonlyArray<{ type: number; pp: number } | null>;
}

/** RGBDS `percent` is `* $ff / 100`, rounded down. */
const percent = (value: number) => Math.floor((value * 0xff) / 100);
const GENDER_RATIOS: Readonly<Record<string, number>> = {
  GENDER_F0: percent(0),
  GENDER_F12_5: percent(12) + 1,
  GENDER_F25: percent(25),
  GENDER_F50: percent(50),
  GENDER_F75: percent(75),
  GENDER_F100: percent(100) - 1,
  GENDER_UNKNOWN: 0xff,
};
/** Item slots no player can hold carry one of these as their name. */
const PLACEHOLDER_ITEMS: ReadonlySet<string> = new Set(["TERU-SAMA", "?"]);

/** A stored name as the game prints it. An unknown control code fails the run. */
function printed(name: string): string {
  const text = name.replaceAll("#", "POK\u00e9").replaceAll("<BSP>", " ");
  if (text.includes("<")) throw new Error(`unknown control code in ${name}`);
  return text;
}

const quoted = (text: string, pattern: RegExp) =>
  matches(text, pattern).map(([name = ""]) => printed(name));

/** Each base stats file starts with its species, then its stats, its types and, later, its gender ratio. */
function extractSpecies(
  text: string,
  species: ReadonlyMap<string, number>,
  types: ReadonlyMap<string, number>,
): Array<SpeciesRow | null> {
  const out: Array<SpeciesRow | null> = [null];
  let id = 0;
  let pair: [number, number] | null = null;
  for (const [first = "", second = ""] of matches(
    text,
    /^db\s+(\w+)(?:,\s*(\w+))?$/,
  )) {
    if (species.has(first) && !second) id = need(species, first);
    else if (types.has(first) && types.has(second))
      pair = [need(types, first), need(types, second)];
    else if (first.startsWith("GENDER_")) {
      const genderRatio = GENDER_RATIOS[first];
      if (genderRatio === undefined || !pair || id !== out.length)
        throw new Error(`bad base stats for species ${id}`);
      out.push({ genderRatio, types: pair });
      pair = null;
    }
  }
  return out;
}

/** Landmark names by ID. The table names a label per landmark, and the label holds the text. */
function extractLandmarks(text: Gen2Source["text"]): Array<string | null> {
  const labels = new Map(
    matches(text.landmarks, /^(\w+):\s*db\s+"([^"]*)@"$/).map(
      ([label = "", name = ""]) => [label, name],
    ),
  );
  const table = matches(
    text.landmarks,
    /^landmark\s+-?\d+,\s*-?\d+,\s*(\w+)$/,
  ).map(([label = ""]) => {
    const name = labels.get(label);
    if (name === undefined) throw new Error(`no landmark text ${label}`);
    return printed(name);
  });
  const constants = [...readConsts(text.landmarkConstants)];
  const last = constants.findIndex(([name]) => name === "LANDMARK_FAST_SHIP");
  if (table.length !== last + 1)
    throw new Error(`${table.length} landmarks but ${last + 1} constants`);
  // ID 0 is the placeholder for maps that have no landmark.
  return [null, ...table.slice(1)];
}

/** TMs and HMs are declared by macro, which advances the item constants like `const`. */
function extractTmhm(text: string): number[] {
  const ids = readConsts(
    text
      .replace(/^MACRO [\s\S]*?^ENDM/gm, "")
      .replace(/^(\s*)add_(tm|hm)\s+/gm, "$1const $2_"),
  );
  const of = (prefix: string) =>
    [...ids].filter(([name]) => name.startsWith(prefix)).map(([, id]) => id);
  const tms = of("tm_");
  const hms = of("hm_");
  if (tms.length !== 50 || hms.length !== 7)
    throw new Error(`${tms.length} TMs and ${hms.length} HMs`);
  return [...tms, ...hms];
}

/** `MapGroupPointers` orders the groups, and each group lists its maps' landmarks in order. */
function extractMapSections(
  text: Gen2Source["text"],
): Array<Array<number | null> | null> {
  const landmarks = readConsts(text.landmarkConstants);
  const groups = new Map<string, Array<number | null>>();
  let group: Array<number | null> | undefined;
  for (const line of text.maps.split("\n")) {
    const label = /^(MapGroup_\w+):/.exec(line)?.[1];
    if (label) {
      group = [null];
      groups.set(label, group);
      continue;
    }
    const landmark = /^\s*map\s+\w+,\s*\w+,\s*\w+,\s*(\w+),/.exec(line)?.[1];
    if (landmark) group?.push(need(landmarks, landmark));
  }
  const order = matches(text.maps, /^dw\s+(MapGroup_\w+)$/).map(
    ([label = ""]) => {
      const maps = groups.get(label);
      if (!maps) throw new Error(`no map group ${label}`);
      return maps;
    },
  );
  if (order.length === 0) throw new Error("no map groups");
  return [null, ...order];
}

function extract(text: Gen2Source["text"]) {
  const moveIds = readConsts(text.moveConstants);
  const types = readConsts(text.typeConstants);
  const speciesData = extractSpecies(
    text.baseStats,
    readConsts(text.pokedexConstants),
    types,
  );
  // The name table runs on past the last species with filler entries.
  const species = quoted(text.speciesNames, /^dname\s+"([^"]*)"/).slice(
    0,
    speciesData.length - 1,
  );
  const moves = quoted(text.moveNames, /^li\s+"([^"]*)"/);
  const moveData: Array<{ type: number; pp: number } | null> = [null];
  for (const [id = "", type = "", pp] of matches(
    text.moves,
    /^move\s+(\w+),\s*\w+,\s*\d+,\s*(\w+),\s*\d+,\s*(\d+),\s*\d+$/,
  )) {
    moveData[need(moveIds, id)] = { type: need(types, type), pp: Number(pp) };
  }
  if (moveData.length !== moves.length + 1)
    throw new Error(
      `${moves.length} move names but ${moveData.length - 1} moves`,
    );
  return {
    shared: {
      charmap: readCharmap(text.charmap),
      species: [null, ...species],
      moves: [null, ...moves],
      speciesData,
      moveData,
      tmhm: extractTmhm(text.itemConstants),
    },
    items: [
      null,
      ...quoted(text.itemNames, /^li\s+"([^"]*)"/).map((name) =>
        PLACEHOLDER_ITEMS.has(name) ? null : name,
      ),
    ],
    locations: extractLandmarks(text),
    mapSections: extractMapSections(text),
  };
}

/** Items and landmarks are keyed by art version. Every other table must agree (amendment 019 §4). */
export function buildGen2Reference(
  sources: readonly Gen2Source[],
): Gen2ReferenceFile {
  const read = sources.map((source) => ({
    source,
    tables: extract(source.text),
  }));
  const [first, ...rest] = read;
  if (!first) throw new Error("no Gen 2 sources");
  const { shared } = first.tables;
  for (const other of rest) {
    for (const key of [
      "charmap",
      "species",
      "moves",
      "speciesData",
      "moveData",
      "tmhm",
    ] as const) {
      if (
        JSON.stringify(shared[key]) !== JSON.stringify(other.tables.shared[key])
      )
        throw new Error(
          `${key} differs between ${first.source.repo} and ${other.source.repo}`,
        );
    }
  }
  const byArt = <K extends "items" | "locations" | "mapSections">(key: K) =>
    Object.fromEntries(
      read.flatMap(({ source, tables }) =>
        source.artKeys.map((art) => [art, tables[key]] as const),
      ),
    );
  return {
    dataFormat: "gen2",
    language: "en",
    provenance: sources.map(({ repo, commit, files }) => ({
      repo,
      commit,
      files,
    })),
    charmap: shared.charmap,
    names: {
      species: shared.species,
      moves: shared.moves,
      items: byArt("items"),
      locations: byArt("locations"),
    },
    speciesData: shared.speciesData,
    tmhm: shared.tmhm,
    mapSections: byArt("mapSections"),
    moveData: shared.moveData,
  };
}

/** One table per line, so a regenerated file diffs by table. */
export function renderGen2Reference(file: Gen2ReferenceFile): string {
  const byArt = (tables: ByArt) =>
    Object.entries(tables)
      .map(([art, names]) => `      "${art}": ${JSON.stringify(names)}`)
      .join(",\n");
  return `${[
    "{",
    `  "dataFormat": ${JSON.stringify(file.dataFormat)},`,
    `  "language": ${JSON.stringify(file.language)},`,
    `  "provenance": ${JSON.stringify(file.provenance)},`,
    `  "charmap": ${JSON.stringify(file.charmap)},`,
    `  "names": {`,
    `    "species": ${JSON.stringify(file.names.species)},`,
    `    "moves": ${JSON.stringify(file.names.moves)},`,
    `    "items": {\n${byArt(file.names.items)}\n    },`,
    `    "locations": {\n${byArt(file.names.locations)}\n    }`,
    "  },",
    `  "speciesData": ${JSON.stringify(file.speciesData)},`,
    `  "tmhm": ${JSON.stringify(file.tmhm)},`,
    `  "mapSections": ${JSON.stringify(file.mapSections)},`,
    `  "moveData": ${JSON.stringify(file.moveData)}`,
    "}",
  ].join("\n")}\n`;
}
