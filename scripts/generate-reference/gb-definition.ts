/** The pret repos the Gen 1 English reference data comes from, pinned (amendment 019 §1). */
export const GB_ROLES = [
  "charmap",
  "speciesNames",
  "dexOrder",
  "pokedexConstants",
  "moveNames",
  "moves",
  "moveConstants",
  "typeConstants",
  "itemNames",
  "itemConstants",
  "mapConstants",
  "townMapEntries",
  "townMapNames",
] as const;
export type GbRole = (typeof GB_ROLES)[number];

export interface GbSourceDefinition {
  readonly repo: string;
  /** The art version whose town map this repo holds. Red and Blue share one, and Yellow adds a map. */
  readonly artKey: "red-blue" | "yellow";
  readonly commit: string;
  readonly files: Readonly<Record<GbRole, string>>;
}

const GEN1_FILES: Readonly<Record<GbRole, string>> = {
  charmap: "constants/charmap.asm",
  speciesNames: "data/pokemon/names.asm",
  dexOrder: "data/pokemon/dex_order.asm",
  pokedexConstants: "constants/pokedex_constants.asm",
  moveNames: "data/moves/names.asm",
  moves: "data/moves/moves.asm",
  moveConstants: "constants/move_constants.asm",
  typeConstants: "constants/type_constants.asm",
  itemNames: "data/items/names.asm",
  itemConstants: "constants/item_constants.asm",
  mapConstants: "constants/map_constants.asm",
  townMapEntries: "data/maps/town_map_entries.asm",
  townMapNames: "data/maps/names.asm",
};

export const gen1Sources: readonly GbSourceDefinition[] = [
  {
    repo: "pret/pokered",
    artKey: "red-blue",
    commit: "fb444ff0ae97dd6f020243b053e8ac42eb5878a5",
    files: GEN1_FILES,
  },
  {
    repo: "pret/pokeyellow",
    artKey: "yellow",
    commit: "30b5c7d30456ec4af493b3a4b5d1bb870472b1fa",
    files: GEN1_FILES,
  },
];
