import { encodeText } from "../gen3/encode";

export interface CfruMon {
  readonly personality?: number;
  readonly species: number;
  readonly heldItem?: number;
  readonly experience?: number;
  readonly ppBonuses?: number;
  readonly ball?: number;
  readonly moves?: readonly number[];
  readonly pp?: readonly number[];
  readonly hiddenAbility?: boolean;
  readonly badEgg?: boolean;
}

const view = (bytes: Uint8Array) => new DataView(bytes.buffer);

/** The first 0x1C bytes, which the party and box records share. */
function header(out: Uint8Array, mon: CfruMon): void {
  view(out).setUint32(0x00, mon.personality ?? 0x108, true);
  view(out).setUint32(0x04, 0x1a85_3039, true);
  out.set(encodeText("LEAFY", 10), 0x08);
  out[0x12] = 2;
  out[0x13] = mon.badEgg ? 0x03 : 0x02;
  out.set(encodeText("RED", 7), 0x14);
}

const ivWord = (mon: CfruMon) =>
  (31 | (mon.hiddenAbility ? 0x8000_0000 : 0)) >>> 0;

export function partyMon(mon: CfruMon): Uint8Array {
  const out = new Uint8Array(100);
  const data = view(out);
  header(out, mon);
  data.setUint16(0x20, mon.species, true);
  data.setUint16(0x22, mon.heldItem ?? 0, true);
  data.setUint32(0x24, mon.experience ?? 135, true);
  out[0x28] = mon.ppBonuses ?? 0;
  out[0x2a] = mon.ball ?? 3;
  for (const [i, id] of (mon.moves ?? [33]).entries())
    data.setUint16(0x2c + i * 2, id, true);
  out.set(mon.pp ?? [35], 0x34);
  data.setUint32(0x48, ivWord(mon), true);
  out[0x54] = 9;
  data.setUint16(0x56, 20, true);
  data.setUint16(0x58, 27, true);
  return out;
}

export function boxMon(mon: CfruMon): Uint8Array {
  const out = new Uint8Array(58);
  const data = view(out);
  header(out, mon);
  data.setUint16(0x1c, mon.species, true);
  data.setUint16(0x1e, mon.heldItem ?? 0, true);
  data.setUint32(0x20, mon.experience ?? 135, true);
  out[0x24] = mon.ppBonuses ?? 0;
  out[0x26] = mon.ball ?? 3;
  const packed = (mon.moves ?? [33]).reduce(
    (word, id, i) => word | (BigInt(id) << BigInt(i * 10)),
    0n,
  );
  for (let i = 0; i < 5; i++)
    out[0x27 + i] = Number((packed >> BigInt(i * 8)) & 0xffn);
  data.setUint32(0x36, ivWord(mon), true);
  return out;
}

/** A header read's bytes from ROM offset 0xA0 with an `RHHEXP` block at `at`. */
export function romHeaderBytes(at: number | null): Uint8Array {
  const out = new Uint8Array(0x36a);
  out.set(new TextEncoder().encode("BPRE"), 0x0c);
  if (at !== null) {
    out.set(new TextEncoder().encode("RHHEXP"), at - 0xa0);
    out.set([1, 9, 2, 1], at - 0xa0 + 6);
  }
  return out;
}
