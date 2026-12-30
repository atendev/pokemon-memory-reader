/** Builds synthetic Gen 1 WRAM. The charmap is written out here so the test doesn't lean on the shipped one. */
export interface Gen1MonSpec {
  species: number;
  nickname: string;
  otName: string;
  otId: number;
  hp: number;
  status?: number;
  types: [number, number];
  moves: [number, number, number, number];
  /** The raw PP bytes: PP Ups in the top two bits. */
  pp: [number, number, number, number];
  experience: number;
  /** hp, atk, def, spe, special. */
  statExp: [number, number, number, number, number];
  dvs: number;
  level: number;
  /** maxHp, atk, def, spe, special. */
  stats: [number, number, number, number, number];
}

export const CHARMANDER: Gen1MonSpec = {
  species: 176,
  nickname: "BLAZE",
  otName: "RED",
  otId: 54321,
  hp: 19,
  types: [20, 20],
  moves: [10, 45, 0, 0],
  pp: [35, 40, 0, 0],
  experience: 70135,
  statExp: [1, 2, 3, 4, 5],
  dvs: 0x2aaa,
  level: 5,
  stats: [20, 11, 10, 13, 12],
};

export function text(value: string, size = 11): Uint8Array {
  const out = new Uint8Array(size);
  [...value].forEach((char, i) => {
    out[i] = 0x80 + char.charCodeAt(0) - "A".charCodeAt(0);
  });
  out[value.length] = 0x50;
  return out;
}

export function encodeMon(spec: Gen1MonSpec): Uint8Array {
  const out = new Uint8Array(44);
  const view = new DataView(out.buffer);
  out[0] = spec.species;
  view.setUint16(1, spec.hp);
  out[4] = spec.status ?? 0;
  out.set(spec.types, 5);
  out.set(spec.moves, 8);
  view.setUint16(12, spec.otId);
  out[14] = spec.experience >> 16;
  view.setUint16(15, spec.experience & 0xffff);
  spec.statExp.forEach((value, i) => {
    view.setUint16(17 + i * 2, value);
  });
  view.setUint16(27, spec.dvs);
  out.set(spec.pp, 29);
  out[33] = spec.level;
  spec.stats.forEach((value, i) => {
    view.setUint16(34 + i * 2, value);
  });
  return out;
}

export interface Gen1PartyBytes {
  count: Uint8Array;
  mons: Uint8Array;
  otNames: Uint8Array;
  nicknames: Uint8Array;
}

export function partyBytes(specs: readonly Gen1MonSpec[]): Gen1PartyBytes {
  const mons = new Uint8Array(6 * 44);
  const otNames = new Uint8Array(6 * 11);
  const nicknames = new Uint8Array(6 * 11);
  specs.forEach((spec, slot) => {
    mons.set(encodeMon(spec), slot * 44);
    otNames.set(text(spec.otName), slot * 11);
    nicknames.set(text(spec.nickname), slot * 11);
  });
  return { count: Uint8Array.of(specs.length), mons, otNames, nicknames };
}

/** A saved or current box: a count, the species list, then 20 mons and both name lists. */
export function boxBytes(specs: readonly (Gen1MonSpec | null)[]): Uint8Array {
  const out = new Uint8Array(1122);
  out[0] = specs.filter(Boolean).length;
  specs.forEach((spec, slot) => {
    if (spec === null) return;
    out[1 + slot] = spec.species;
    const mon = encodeMon(spec).slice(0, 33);
    mon[3] = spec.level;
    out.set(mon, 22 + slot * 33);
    out.set(text(spec.otName), 682 + slot * 11);
    out.set(text(spec.nickname), 902 + slot * 11);
  });
  return out;
}

/** `battle_struct`. `slot` is the enemy's party slot; a wild mon holds its level there. */
export function battleMon(spec: Gen1MonSpec, slot = 0): Uint8Array {
  const out = new Uint8Array(29);
  const view = new DataView(out.buffer);
  out[0] = spec.species;
  view.setUint16(1, spec.hp);
  out[3] = slot;
  out[4] = spec.status ?? 0;
  out.set(spec.types, 5);
  out.set(spec.moves, 8);
  view.setUint16(12, spec.dvs);
  out[14] = spec.level;
  spec.stats.forEach((value, i) => {
    view.setUint16(15 + i * 2, value);
  });
  out.set(spec.pp, 25);
  return out;
}
