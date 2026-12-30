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

/** Saved and current boxes share one layout: count, species list, then the mons and both name lists. */
export const BOX = {
  count: 12,
  slots: 20,
  monSize: 33,
  mons: 22,
  otNames: 682,
  nicknames: 902,
  size: 1122,
} as const;

/** A box struct is a party struct's first 33 bytes, with the level at this offset. */
export const BOX_LEVEL = 3;

/** `battle_struct`, the active mon on either side. */
export const BATTLE_MON = {
  size: 29,
  species: 0,
  hp: 1,
  /** The enemy's party slot, 0xFF before the first one is sent out. */
  partySlot: 3,
  status: 4,
  type1: 5,
  type2: 6,
  moves: 8,
  dvs: 12,
  level: 14,
  maxHp: 15,
  atk: 17,
  def: 19,
  spe: 21,
  spc: 23,
  pp: 25,
} as const;

export const BAG_CAPACITY = 20;
/** `wTrainerName` is 13 bytes. */
export const TRAINER_NAME_LENGTH = 13;
