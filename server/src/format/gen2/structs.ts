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
