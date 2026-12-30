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
] as const;
export type GbRole = (typeof GB_ROLES)[number];

export interface GbSourceDefinition {
  readonly repo: string;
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
};

export const gen1Sources: readonly GbSourceDefinition[] = [
  {
    repo: "pret/pokered",
    commit: "fb444ff0ae97dd6f020243b053e8ac42eb5878a5",
    files: GEN1_FILES,
  },
  {
    repo: "pret/pokeyellow",
    commit: "30b5c7d30456ec4af493b3a4b5d1bb870472b1fa",
    files: GEN1_FILES,
  },
];
