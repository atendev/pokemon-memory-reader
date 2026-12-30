/** Gen 1 struct layouts, written from pret's `macros/ram.asm`. Multi-byte values are big-endian. */
export const PARTY_MAX = 6;
/** Names are 10 characters and a 0x50 terminator. */
export const NAME_LENGTH = 11;

export const PARTY_MON = {
  size: 44,
  species: 0,
  hp: 1,
  status: 4,
  type1: 5,
  type2: 6,
  moves: 8,
  otId: 12,
  experience: 14,
  hpExp: 17,
  atkExp: 19,
  defExp: 21,
  speExp: 23,
  spcExp: 25,
  dvs: 27,
  pp: 29,
  level: 33,
  maxHp: 34,
  atk: 36,
  def: 38,
  spe: 40,
  spc: 42,
} as const;
