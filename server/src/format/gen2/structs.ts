/** Gen 2 struct layouts, written from pret's `macros/ram.asm`. Multi-byte values are big-endian. */
export const PARTY_MON = {
  size: 48,
  species: 0,
  item: 1,
  moves: 2,
  otId: 6,
  experience: 8,
  statExp: 11,
  dvs: 21,
  pp: 23,
  happiness: 27,
  pokerus: 28,
  caughtTimeLevel: 29,
  caughtGenderLocation: 30,
  level: 31,
  status: 32,
  hp: 34,
  maxHp: 36,
  atk: 38,
  def: 40,
  spe: 42,
  spa: 44,
  spd: 46,
} as const;

/** The byte an egg has in the party's species list. Its struct holds the species that will hatch. */
export const EGG = 0xfd;
export const LAST_SPECIES = 251;

/**
 * Saved and current boxes share one layout: count, species list, then the mons and both name lists.
 * A box struct is a party struct's first 32 bytes.
 */
export const BOX = {
  count: 14,
  slots: 20,
  monSize: 32,
  species: 1,
  mons: 22,
  otNames: 662,
  nicknames: 882,
  size: 1102,
} as const;
/** `wBoxNames` holds one name of this length per box. */
export const BOX_NAME_LENGTH = 9;

/** `battle_struct`, the active mon on either side. */
export const BATTLE_MON = {
  size: 32,
  species: 0,
  item: 1,
  moves: 2,
  dvs: 6,
  pp: 8,
  level: 13,
  status: 14,
  hp: 16,
  maxHp: 18,
  atk: 20,
  def: 22,
  spe: 24,
  spa: 26,
  spd: 28,
  type1: 30,
  type2: 31,
} as const;

export const POCKETS = {
  items: 20,
  keyItems: 25,
  balls: 12,
  tms: 50,
  hms: 7,
} as const;
/** `TRAINER_CLASS_NAME_LENGTH`, the size of `wOTClassName`. */
export const CLASS_NAME_LENGTH = 13;
