/** Readers for the RGBDS syntax of the Game Boy pret repos, and the reference file they build. */
import type { GbRole } from "./gb-definition";

export type GbFiles = Readonly<Record<GbRole, string>>;

export interface GbSource {
  readonly repo: string;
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
  };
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
  return {
    charmap: readCharmap(text.charmap),
    names: { species: [null, ...species], moves: [null, ...moves] },
    dex: [null, ...dex],
    moveData,
  };
}

/** Every source must give the same tables, or they need per-game keys (amendment 019 §4). */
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
    ...first.tables,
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
    `    "moves": ${JSON.stringify(file.names.moves)}`,
    "  },",
    `  "dex": ${JSON.stringify(file.dex)},`,
    `  "moveData": ${JSON.stringify(file.moveData)}`,
    "}",
  ].join("\n")}\n`;
}
