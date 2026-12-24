import {
  type Constants,
  field,
  printCodes,
  readConstants,
  readEntries,
  readMacros,
  stringLiteral,
  stripComments,
} from "./c";
import type { Layout, SourceRole } from "./definition";

export interface SpeciesRow {
  /** Raw type IDs as the game stores them. */
  readonly types: readonly [number, number];
  readonly genderRatio: number;
  readonly growthRate: number;
  readonly abilities: readonly [number, number];
}

export interface MoveRow {
  readonly type: number;
  readonly pp: number;
}

/** What one repo says, keyed by the game's numeric IDs. */
export interface Extracted {
  readonly species: Map<number, string>;
  readonly moves: Map<number, string>;
  readonly items: Map<number, string>;
  readonly abilities: Map<number, string>;
  readonly speciesData: Map<number, SpeciesRow>;
  readonly dex: Map<number, number>;
  readonly moveData: Map<number, MoveRow>;
  /** Every glyph the charmap gives a byte, in file order. */
  readonly latin: Map<number, string[]>;
  readonly kana: Map<number, string[]>;
  /** Map-section names by section ID. A section with no name or an empty one is left out. */
  readonly locations: Map<number, string>;
}

export type Files = Readonly<Record<SourceRole, string>>;

const NAME_ENTRY = /\[([A-Z][A-Z0-9_]*)\]\s*=\s*(_\("(?:[^"\\]|\\.)*"\))/g;

function need(constants: Constants, name: string, where: string): number {
  const value = constants.get(name);
  if (value === undefined)
    throw new Error(`${where}: unknown constant ${name}`);
  return value;
}

/** Lines like `[SPECIES_FOO] = _("FOO"),` to ID to text. ID 0 is skipped (amendment 019 §2). */
function namedTable(
  text: string,
  constants: Constants,
  where: string,
): Map<number, string> {
  const out = new Map<number, string>();
  for (const match of stripComments(text).matchAll(NAME_ENTRY)) {
    const id = need(constants, match[1] ?? "", where);
    if (id === 0) continue;
    out.set(id, stringLiteral(match[2] ?? ""));
  }
  return out;
}

function rubyAbilities(text: string): Map<number, string> {
  const out = new Map<number, string>();
  let id = 0;
  for (const match of text.matchAll(/\.string\s+"([^"]*)\$"\s*,\s*\d+/g)) {
    if (id > 0) out.set(id, match[1] ?? "");
    id++;
  }
  return out;
}

const ITEM_NAME = /\.name\s*=\s*(_\("(?:[^"\\]|\\.)*"\))/;

/**
 * Item names by numeric ID. Emerald keys its table by constant. Ruby and FireRed list entries in ID
 * order, so the position is the ID, and an entry that names its own ID must agree with its position.
 * Filler entries such as `????????` are kept (amendment 019 §2).
 */
function items(
  text: string,
  layout: Layout,
  constants: Constants,
): Map<number, string> {
  const out = new Map<number, string>();
  const put = (id: number, name: string) => {
    if (id !== 0) out.set(id, name);
  };
  const listed = (names: Array<{ name: string; itemId: string }>) => {
    names.forEach(({ name, itemId }, position) => {
      if (
        itemId !== "ITEM_NONE" &&
        need(constants, itemId, "items") !== position
      ) {
        throw new Error(`items: ${itemId} sits at list position ${position}`);
      }
      put(position, name);
    });
  };
  if (layout === "firered") {
    const json = JSON.parse(text) as {
      items: Array<{ english: string; itemId: string }>;
    };
    listed(
      json.items.map((item) => ({
        name: printCodes(item.english),
        itemId: item.itemId,
      })),
    );
  } else if (layout === "ruby") {
    listed(
      [
        ...stripComments(text).matchAll(
          /\.name\s*=\s*(_\("(?:[^"\\]|\\.)*"\))\s*,\s*\.itemId\s*=\s*(ITEM_\w+)/g,
        ),
      ].map((match) => ({
        name: stringLiteral(match[1] ?? ""),
        itemId: match[2] ?? "",
      })),
    );
  } else {
    for (const [key, body] of readEntries(text, /ITEM_\w+/)) {
      const name = ITEM_NAME.exec(body)?.[1];
      if (name === undefined) throw new Error(`items: ${key} has no name`);
      // The TM and HM keys are macros outside the constants file, so those entries name their own ID.
      const own = /\.itemId\s*=\s*(ITEM_\w+)/.exec(body)?.[1] ?? "ITEM_NONE";
      const ownId =
        own === "ITEM_NONE" ? undefined : need(constants, own, "items");
      const keyId = constants.get(key);
      if (keyId !== undefined && ownId !== undefined && keyId !== ownId) {
        throw new Error(`items: ${key} is ${keyId} but names itself ${ownId}`);
      }
      const id = keyId ?? ownId;
      if (id === undefined)
        throw new Error(`items: ${key} has no resolvable ID`);
      put(id, stringLiteral(name));
    }
  }
  return out;
}

function gender(text: string, constants: Constants): number {
  const percent = /^PERCENT_FEMALE\(\s*([\d.]+)\s*\)$/.exec(text);
  if (percent)
    return Math.floor(Math.min(254, (Number(percent[1]) * 255) / 100));
  return need(constants, text, "genderRatio");
}

function pair(
  text: string | null,
  constants: Constants,
  where: string,
): [number, number] {
  const inner = /^\{([^}]*)\}$/.exec(text ?? "")?.[1];
  const parts = (inner ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length !== 2)
    throw new Error(`${where}: expected two values in ${text}`);
  return [
    need(constants, parts[0] ?? "", where),
    need(constants, parts[1] ?? "", where),
  ];
}

function speciesData(
  text: string,
  layout: Layout,
  constants: Constants,
  species: Constants,
): Map<number, SpeciesRow> {
  const out = new Map<number, SpeciesRow>();
  const entries = readEntries(text, /SPECIES_\w+/, readMacros(text));
  for (const [key, body] of entries) {
    const id = need(species, key, "species info");
    if (id === 0) continue;
    const types =
      layout === "ruby"
        ? ([
            need(constants, field(body, "type1") ?? "", `${key} type1`),
            need(constants, field(body, "type2") ?? "", `${key} type2`),
          ] as [number, number])
        : pair(field(body, "types"), constants, `${key} types`);
    const abilities =
      layout === "ruby"
        ? ([
            need(constants, field(body, "ability1") ?? "", `${key} ability1`),
            need(constants, field(body, "ability2") ?? "", `${key} ability2`),
          ] as [number, number])
        : pair(field(body, "abilities"), constants, `${key} abilities`);
    out.set(id, {
      types,
      genderRatio: gender(field(body, "genderRatio") ?? "", constants),
      growthRate: need(
        constants,
        field(body, "growthRate") ?? "",
        `${key} growthRate`,
      ),
      abilities,
    });
  }
  return out;
}

function moveData(
  text: string,
  constants: Constants,
  moves: Constants,
): Map<number, MoveRow> {
  const out = new Map<number, MoveRow>();
  for (const [key, body] of readEntries(text, /MOVE_\w+/)) {
    const id = need(moves, key, "move info");
    if (id === 0) continue;
    const pp = Number(field(body, "pp"));
    if (!Number.isInteger(pp)) throw new Error(`${key}: pp is not a number`);
    out.set(id, {
      type: need(constants, field(body, "type") ?? "", `${key} type`),
      pp,
    });
  }
  return out;
}

/**
 * Map-section names by numeric ID. pret builds the section constants as an enum in this file's order,
 * so a section's position in the list is the ID that a Gen 3 mon stores as its met location.
 */
function mapSections(text: string): Map<number, string> {
  const parsed = JSON.parse(text) as {
    map_sections?: Array<{ id?: string; name?: string | null }>;
  };
  if (!Array.isArray(parsed.map_sections))
    throw new Error("region map sections: no map_sections list");
  const out = new Map<number, string>();
  const seen = new Set<string>();
  parsed.map_sections.forEach((section, id) => {
    if (!section.id?.startsWith("MAPSEC_"))
      throw new Error(`region map sections: entry ${id} has no MAPSEC id`);
    if (seen.has(section.id))
      throw new Error(`region map sections: ${section.id} is listed twice`);
    seen.add(section.id);
    const name = section.name ? printCodes(section.name).trim() : "";
    if (name !== "") out.set(id, name);
  });
  return out;
}

/** Species ID to National Dex number, from the array pret keeps for it. */
function dexOrder(
  text: string,
  layout: Layout,
  species: Constants,
  dexNumbers: Constants,
): Map<number, number> {
  const clean = stripComments(text);
  const head = /SpeciesToNationalPokedexNum\s*\[[^\]]*\]\s*=\s*\{/.exec(clean);
  if (!head) throw new Error("no species to National Dex array");
  const start = head.index + head[0].length - 1;
  let depth = 0;
  let end = start;
  for (; end < clean.length; end++) {
    if (clean[end] === "{") depth++;
    else if (clean[end] === "}" && --depth === 0) break;
  }
  const body = clean.slice(start + 1, end);
  const out = new Map<number, number>();
  if (layout === "ruby") {
    let slot = 1;
    for (const match of body.matchAll(/NATIONAL_DEX_\w+/g)) {
      out.set(slot++, need(dexNumbers, match[0], "dex"));
    }
    return out;
  }
  for (const match of body.matchAll(/SPECIES_TO_NATIONAL\(\s*(\w+)\s*\)/g)) {
    out.set(
      need(species, `SPECIES_${match[1]}`, "dex"),
      need(dexNumbers, `NATIONAL_DEX_${match[1]}`, "dex"),
    );
  }
  return out;
}

/**
 * pret's charmap holds a Latin set, then kana sets at the same byte values, then control codes.
 * Only quoted single characters are text, plus the `PKMN` ligature's two bytes. `@ Hiragana` starts the kana
 * set and `@ string placeholders` ends it.
 */
function charmap(text: string): {
  latin: Map<number, string[]>;
  kana: Map<number, string[]>;
} {
  const latin = new Map<number, string[]>();
  const kana = new Map<number, string[]>();
  let target: Map<number, string[]> | null = latin;
  for (const line of text.split("\n")) {
    if (line.startsWith("@")) {
      if (/^@\s*Hiragana/.test(line)) target = kana;
      else if (/^@\s*string placeholders/.test(line)) target = null;
      continue;
    }
    const ligature =
      /^PKMN\s*=\s*([0-9A-Fa-f]{2})\s+([0-9A-Fa-f]{2})\s*(?:@.*)?$/.exec(
        line.trim(),
      );
    if (ligature && target) {
      target.set(Number.parseInt(ligature[1] ?? "", 16), ["PK"]);
      target.set(Number.parseInt(ligature[2] ?? "", 16), ["MN"]);
      continue;
    }
    const match =
      /^'(\\'|[^'\\]{1,2})'\s*=\s*([0-9A-Fa-f]{2})\s*(?:@.*)?$/.exec(
        line.trim(),
      );
    if (!match || !target) continue;
    const glyph = (match[1] ?? "").replace("\\'", "'");
    if ([...glyph].length !== 1) continue;
    const byte = Number.parseInt(match[2] ?? "", 16);
    target.set(byte, [...(target.get(byte) ?? []), glyph]);
  }
  return { latin, kana };
}

export function extract(layout: Layout, files: Files): Extracted {
  const species = readConstants(files.speciesConstants);
  const moves = readConstants(files.moveConstants);
  const itemIds = readConstants(files.itemConstants);
  const abilityIds = readConstants(files.abilityConstants);
  const shared = readConstants(
    files.growthConstants,
    readConstants(files.pokemonConstants, new Map(abilityIds)),
  );
  const dexNumbers = readConstants(files.pokedexConstants);
  return {
    species: namedTable(files.speciesNames, species, "species names"),
    moves: namedTable(files.moveNames, moves, "move names"),
    items: items(files.items, layout, itemIds),
    abilities:
      layout === "ruby"
        ? rubyAbilities(files.abilityNames)
        : namedTable(files.abilityNames, abilityIds, "ability names"),
    speciesData: speciesData(files.speciesInfo, layout, shared, species),
    dex: dexOrder(files.dexOrder, layout, species, dexNumbers),
    moveData: moveData(files.moveInfo, shared, moves),
    locations: mapSections(files.mapSections),
    ...charmap(files.charmap),
  };
}
