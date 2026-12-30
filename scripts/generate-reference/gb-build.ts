/** Readers for the RGBDS syntax of the Game Boy pret repos, and the reference file they build. */
import type { GbRole } from "./gb-definition";

export type GbFiles = Readonly<Record<GbRole, string>>;

export interface GbSource {
  readonly repo: string;
  readonly artKey: string;
  readonly commit: string;
  readonly files: readonly string[];
  readonly text: GbFiles;
}

export interface GbReferenceFile {
  readonly dataFormat: "gen1";
  readonly language: "en";
  readonly provenance: ReadonlyArray<{
    readonly repo: string;
    readonly commit: string;
    readonly files: readonly string[];
  }>;
  /** Byte to glyph, 256 entries, null where unmapped. */
  readonly charmap: ReadonlyArray<string | null>;
  /** Index is the game's internal ID. Index 0 is null. */
  readonly names: {
    readonly species: ReadonlyArray<string | null>;
    readonly moves: ReadonlyArray<string | null>;
    readonly items: ReadonlyArray<string | null>;
    /** The town map's location names, indexed by name ID. */
    readonly locations: ReadonlyArray<string>;
  };
  /** Per art version, the location name ID of each map ID. A map past the end has no entry. */
  readonly mapSections: Readonly<Record<string, ReadonlyArray<number>>>;
  /** Index is the internal species ID. null where the ID has no National Dex number. */
  readonly dex: ReadonlyArray<number | null>;
  readonly moveData: ReadonlyArray<{ type: number; pp: number } | null>;
}

const lines = (text: string) =>
  text.split("\n").map((line) => line.replace(/;.*$/, "").trim());

const number = (text: string) =>
  text.startsWith("$") ? Number.parseInt(text.slice(1), 16) : Number(text);

/** `const_def`, `const`, `const_skip` and `const_next` to a name to value table. */
export function readConsts(text: string): Map<string, number> {
  const out = new Map<string, number>();
  let value = 0;
  for (const line of lines(text)) {
    const [, op, arg] =
      /^(const_def|const_skip|const_next|const)(?:\s+([$\w]+))?/.exec(line) ??
      [];
    if (op === "const_def") value = arg ? number(arg) : 0;
    else if (op === "const_next") value = number(arg ?? "");
    else if (op === "const_skip") value += arg ? number(arg) : 1;
    else if (op === "const" && arg) out.set(arg, value++);
  }
  return out;
}

/** Control codes that can sit in a stored name: `#` in text, and the OT name of an in-game trade. */
const NAMED_CONTROLS: ReadonlyMap<number, string> = new Map([
  [0x54, "POKé"],
  [0x5d, "TRAINER"],
]);
const FIRST_GLYPH = 0x7f;
const LIGATURES: Readonly<Record<string, string>> = {
  "<PK>": "PK",
  "<MN>": "MN",
  "<DOT>": ".",
};

/** Glyphs of the town map and naming screen sheets, listed before the text font's glyph for the same byte. */
const OTHER_SHEET_GLYPHS: ReadonlySet<string> = new Set(["▲", "<ED>"]);

/** The first text glyph each printable byte has. Later lines reuse bytes for Japanese text. */
export function readCharmap(text: string): Array<string | null> {
  const out: Array<string | null> = new Array(256).fill(null);
  for (const [byte, glyph] of NAMED_CONTROLS) out[byte] = glyph;
  for (const line of lines(text)) {
    const [, glyph, hex] =
      /^charmap\s+"([^"]+)",\s*\$([0-9a-f]{2})$/i.exec(line) ?? [];
    if (!glyph || !hex || OTHER_SHEET_GLYPHS.has(glyph)) continue;
    const byte = Number.parseInt(hex, 16);
    if (byte >= FIRST_GLYPH) out[byte] ??= LIGATURES[glyph] ?? glyph;
  }
  return out;
}

export function matches(text: string, pattern: RegExp): string[][] {
  return lines(text).flatMap((line) => {
    const match = pattern.exec(line);
    return match ? [match.slice(1)] : [];
  });
}

export function need(table: ReadonlyMap<string, number>, name: string): number {
  const value = table.get(name);
  if (value === undefined) throw new Error(`unknown constant ${name}`);
  return value;
}

/** Item names by ID. HMs and TMs have no stored name: the game builds "HM01" and "TM01", and so does this. */
function itemNames(namesText: string, constantsText: string) {
  const items: Array<string | null> = [
    null,
    ...matches(namesText, /^li\s+"([^"]*)"/).map(([name]) => name ?? ""),
  ];
  const counts = { HM: 0, TM: 0 };
  let value = 0;
  // A macro body's own `const` is not an item.
  const outsideMacros = constantsText.replace(
    /^\s*MACRO\b[\s\S]*?^\s*ENDM\b/gm,
    "",
  );
  for (const line of lines(outsideMacros)) {
    const [, op, arg] =
      /^(const_def|const_skip|const_next|const|add_hm|add_tm)(?:\s+([$\w]+))?/.exec(
        line,
      ) ?? [];
    if (op === "const_def") value = arg ? number(arg) : 0;
    else if (op === "const_next") value = number(arg ?? "");
    else if (op === "const_skip") value += arg ? number(arg) : 1;
    else if (op === "const") value++;
    else if (op === "add_hm" || op === "add_tm") {
      const kind = op === "add_hm" ? "HM" : "TM";
      counts[kind]++;
      items[value++] = `${kind}${String(counts[kind]).padStart(2, "0")}`;
    }
  }
  return Array.from(items, (name) => name ?? null);
}

/** Text macros the town map names use. */
const placeName = (text: string) =>
  text.replace(/@$/, "").replaceAll("#", "POKé").replaceAll("<PKMN>", "PKMN");

/**
 * The town map's lookup, as `LoadTownMapEntry` does it: an outdoor map indexes its own entry, and
 * an indoor map takes the first group whose end is above its ID.
 */
function townMap(mapText: string, entriesText: string, namesText: string) {
  const labels = matches(namesText, /^(\w+):\s+db\s+"([^"]*)"$/);
  const nameId = (label: string) => {
    const id = labels.findIndex(([name]) => name === label);
    if (id < 0) throw new Error(`unknown town map name ${label}`);
    return id;
  };
  const groupEnds = new Map<string, number>();
  let maps = 0;
  for (const line of lines(mapText)) {
    if (/^map_const\s+\w+,/.test(line)) maps++;
    const [, group] = /^end_indoor_group\s+(\w+)$/.exec(line) ?? [];
    if (group) groupEnds.set(group, maps);
  }
  const sections = matches(
    entriesText,
    /^outdoor_map\s+\d+,\s*\d+,\s*(\w+)$/,
  ).map(([label = ""]) => nameId(label));
  for (const [group = "", label = ""] of matches(
    entriesText,
    /^indoor_map\s+(\w+),\s*\d+,\s*\d+,\s*(\w+)$/,
  )) {
    const end = need(groupEnds, group);
    while (sections.length < end) sections.push(nameId(label));
  }
  return {
    locations: labels.map(([, name = ""]) => placeName(name)),
    sections,
  };
}

function extract(text: GbFiles) {
  const pokedex = readConsts(text.pokedexConstants);
  const moveIds = readConsts(text.moveConstants);
  const types = readConsts(text.typeConstants);
  const species = matches(text.speciesNames, /^dname\s+"([^"]*)"/).map(
    ([name]) => name ?? "",
  );
  const dex = matches(text.dexOrder, /^db\s+(\w+)$/).map(([name = ""]) =>
    name === "0" ? null : need(pokedex, name),
  );
  if (species.length !== dex.length)
    throw new Error(
      `${species.length} species names but ${dex.length} dex entries`,
    );
  const moves = matches(text.moveNames, /^li\s+"([^"]*)"/).map(
    ([name]) => name ?? "",
  );
  const moveData: Array<{ type: number; pp: number } | null> = [null];
  for (const [id = "", type = "", pp] of matches(
    text.moves,
    /^move\s+(\w+),\s*\w+,\s*\d+,\s*(\w+),\s*\d+,\s*(\d+)$/,
  )) {
    moveData[need(moveIds, id)] = { type: need(types, type), pp: Number(pp) };
  }
  if (moveData.length !== moves.length + 1)
    throw new Error(
      `${moves.length} move names but ${moveData.length - 1} moves`,
    );
  const { locations, sections } = townMap(
    text.mapConstants,
    text.townMapEntries,
    text.townMapNames,
  );
  return {
    sections,
    charmap: readCharmap(text.charmap),
    names: {
      species: [null, ...species],
      moves: [null, ...moves],
      items: itemNames(text.itemNames, text.itemConstants),
      locations,
    },
    dex: [null, ...dex],
    moveData,
  };
}

/** Every source must give the same tables, or they need per-game keys (amendment 019 §4). The town map's sections are keyed by art version. */
export function buildGbReference(
  sources: readonly GbSource[],
): GbReferenceFile {
  const [first, ...rest] = sources.map((source) => ({
    source,
    tables: extract(source.text),
  }));
  if (!first) throw new Error("no Gen 1 sources");
  for (const other of rest) {
    for (const key of ["charmap", "names", "dex", "moveData"] as const) {
      if (
        JSON.stringify(first.tables[key]) !== JSON.stringify(other.tables[key])
      )
        throw new Error(
          `${key} differs between ${first.source.repo} and ${other.source.repo}`,
        );
    }
  }
  return {
    dataFormat: "gen1",
    language: "en",
    provenance: sources.map(({ repo, commit, files }) => ({
      repo,
      commit,
      files,
    })),
    charmap: first.tables.charmap,
    names: first.tables.names,
    dex: first.tables.dex,
    moveData: first.tables.moveData,
    mapSections: Object.fromEntries(
      [first, ...rest].map(({ source, tables }) => [
        source.artKey,
        tables.sections,
      ]),
    ),
  };
}

/** One table per line, so a regenerated file diffs by table. */
export function renderGbReference(file: GbReferenceFile): string {
  return `${[
    "{",
    `  "dataFormat": ${JSON.stringify(file.dataFormat)},`,
    `  "language": ${JSON.stringify(file.language)},`,
    `  "provenance": ${JSON.stringify(file.provenance)},`,
    `  "charmap": ${JSON.stringify(file.charmap)},`,
    `  "names": {`,
    `    "species": ${JSON.stringify(file.names.species)},`,
    `    "moves": ${JSON.stringify(file.names.moves)},`,
    `    "items": ${JSON.stringify(file.names.items)},`,
    `    "locations": ${JSON.stringify(file.names.locations)}`,
    "  },",
    `  "dex": ${JSON.stringify(file.dex)},`,
    `  "moveData": ${JSON.stringify(file.moveData)},`,
    `  "mapSections": {`,
    Object.entries(file.mapSections)
      .map(
        ([key, table]) =>
          `    ${JSON.stringify(key)}: ${JSON.stringify(table)}`,
      )
      .join(",\n"),
    "  }",
    "}",
  ].join("\n")}\n`;
}
