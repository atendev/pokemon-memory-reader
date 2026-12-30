/** Builds synthetic Gen 2 WRAM. The charmap is written out here so the test doesn't lean on the shipped one. */
export interface Gen2MonSpec {
  species: number;
  nickname: string;
  item?: number;
  egg?: boolean;
  dvs?: number;
  happiness?: number;
  pokerus?: number;
  caught?: [number, number];
  status?: number;
}

/** Cyndaquil holding a Berry, caught by a girl at New Bark Town in the morning at level 5. */
export const CYNDAQUIL: Gen2MonSpec = {
  species: 155,
  nickname: "BLAZE",
  item: 0xad,
  dvs: 0x2aaa,
  happiness: 70,
  caught: [0x45, 0x81],
};

export function text(value: string, size = 11): Uint8Array {
  const out = new Uint8Array(size);
  [...value].forEach((char, i) => {
    out[i] = 0x80 + char.charCodeAt(0) - "A".charCodeAt(0);
  });
  out[value.length] = 0x50;
  return out;
}

export function encodeMon(spec: Gen2MonSpec): Uint8Array {
  const out = new Uint8Array(48);
  const view = new DataView(out.buffer);
  out[0] = spec.species;
  out[1] = spec.item ?? 0;
  out.set([33, 43], 2);
  view.setUint16(6, 54321);
  out[8] = 1;
  view.setUint16(9, 0x11f7);
  [1, 2, 3, 4, 5].forEach((value, i) => {
    view.setUint16(11 + i * 2, value);
  });
  view.setUint16(21, spec.dvs ?? 0);
  out.set([35, 0x40 | 30], 23);
  out[27] = spec.happiness ?? 0;
  out[28] = spec.pokerus ?? 0;
  out.set(spec.caught ?? [0, 0], 29);
  out[31] = 5;
  out[32] = spec.status ?? 0;
  [19, 20, 11, 10, 13, 12, 14].forEach((value, i) => {
    view.setUint16(34 + i * 2, value);
  });
  return out;
}

export interface Gen2PartyBytes {
  count: Uint8Array;
  species: Uint8Array;
  mons: Uint8Array;
  otNames: Uint8Array;
  nicknames: Uint8Array;
}

export function partyBytes(specs: readonly Gen2MonSpec[]): Gen2PartyBytes {
  const species = new Uint8Array(6);
  const mons = new Uint8Array(6 * 48);
  const otNames = new Uint8Array(6 * 11);
  const nicknames = new Uint8Array(6 * 11);
  specs.forEach((spec, slot) => {
    species[slot] = spec.egg ? 0xfd : spec.species;
    mons.set(encodeMon(spec), slot * 48);
    otNames.set(text("GOLD"), slot * 11);
    nicknames.set(text(spec.nickname), slot * 11);
  });
  return {
    count: Uint8Array.of(specs.length),
    species,
    mons,
    otNames,
    nicknames,
  };
}

/** A 1102-byte box: count, species list, 32-byte mons and both name lists. */
export function boxBytes(specs: readonly Gen2MonSpec[]): Uint8Array {
  const out = new Uint8Array(1102);
  out[0] = specs.length;
  specs.forEach((spec, slot) => {
    out[1 + slot] = spec.egg ? 0xfd : spec.species;
    out.set(encodeMon(spec).subarray(0, 32), 22 + slot * 32);
    out.set(text("GOLD"), 662 + slot * 11);
    out.set(text(spec.nickname), 882 + slot * 11);
  });
  return out;
}

/** The 32-byte battle struct of a level 5 mon with 19 of 20 HP. */
export function battleMon(spec: Gen2MonSpec, status = 0): Uint8Array {
  const out = new Uint8Array(32);
  const view = new DataView(out.buffer);
  out[0] = spec.species;
  out[1] = spec.item ?? 0;
  out.set([33, 43], 2);
  view.setUint16(6, spec.dvs ?? 0);
  out.set([35, 30], 8);
  out[13] = 5;
  out[14] = status;
  [19, 20, 11, 10, 13, 12, 14].forEach((value, i) => {
    view.setUint16(16 + i * 2, value);
  });
  out.set([20, 20], 30);
  return out;
}
