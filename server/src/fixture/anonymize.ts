import {
  BOX_MON_SIZE,
  PARTY_MON,
  PLAYER,
  STORAGE,
} from "../format/gen3/structs";
import type { Capture, Located } from "./capture";
import type { RecordedRegion } from "./file";

/** "ANON" in the Gen 3 English charmap. */
const NAME = [0xbb, 0xc8, 0xc9, 0xc8];

/** `struct BattlePokemon` (pokeemerald): the OT fields are stored in the clear here. */
const BATTLE_MON = { size: 0x58, otName: 0x3c, otNameSize: 8, otId: 0x54 };

const writeName = (view: DataView, at: number, length: number): void => {
  for (let i = 0; i < length; i++) view.setUint8(at + i, NAME[i] ?? 0xff);
};

const xor32 = (view: DataView, at: number, mask: number): void =>
  view.setUint32(at, (view.getUint32(at, true) ^ mask) >>> 0, true);

/**
 * A stored Pokémon. Its secure block is keyed by `otId ^ personality`, so the same mask goes over
 * each of its words. The plain data and so the checksum stay as they were.
 */
function storedMon(view: DataView, at: number, mask: number): void {
  const otId = view.getUint32(at + PARTY_MON.otId, true);
  if (view.getUint32(at + PARTY_MON.personality, true) === 0 && otId === 0)
    return;
  xor32(view, at + PARTY_MON.otId, mask);
  writeName(view, at + PARTY_MON.otName, PARTY_MON.otNameLength);
  for (let i = 0; i < PARTY_MON.secureSize; i += 4)
    xor32(view, at + PARTY_MON.secure + i, mask);
}

function battleMon(view: DataView, at: number, mask: number): void {
  if (view.getUint16(at, true) === 0) return;
  xor32(view, at + BATTLE_MON.otId, mask);
  writeName(view, at + BATTLE_MON.otName, BATTLE_MON.otNameSize);
}

type Rewrite = (view: DataView, mask: number, key: number) => void;

const each =
  (
    start: number,
    stride: number,
    mon: (view: DataView, at: number, mask: number) => void,
  ): Rewrite =>
  (view, mask) => {
    for (let at = start; at + stride <= view.byteLength; at += stride)
      mon(view, at, mask);
  };

/** What each declared Gen 3 region holds that names the owner. */
const REWRITES: Readonly<Record<string, Rewrite>> = {
  "player.identity": (view, _mask, key) => {
    writeName(view, PLAYER.name, PLAYER.nameLength);
    for (const at of [PLAYER.trainerId, PLAYER.secretId])
      view.setUint16(at, view.getUint16(at, true) ^ key, true);
  },
  "party.party": each(0, PARTY_MON.size, storedMon),
  "battle.enemyParty": each(0, PARTY_MON.size, storedMon),
  "battle.mons": each(0, BATTLE_MON.size, battleMon),
  "boxes.storage": (view, mask) => {
    for (let i = 0; i < STORAGE.boxCount * STORAGE.slotCount; i++)
      storedMon(view, STORAGE.boxes + i * BOX_MON_SIZE, mask);
  },
};

const viewOf = (
  regions: readonly RecordedRegion[],
  { at, length }: Located,
): DataView => {
  const region = regions.find(
    (r) =>
      r.domain === at.domain &&
      r.offset <= at.offset &&
      at.offset + length <= r.offset + r.bytes.length,
  ) as RecordedRegion;
  return new DataView(
    region.bytes.buffer,
    region.bytes.byteOffset + at.offset - region.offset,
    length,
  );
};

/**
 * Overwrites the player name, OT names and trainer IDs of a Gen 3 capture, in place (spec §12.4).
 * Every trainer ID and secret ID is XORed with the same `key`, so `tid ^ sid` and with it
 * shininess hold, and which Pokémon are the player's own stays true.
 */
export function anonymizeGen3(
  { regions, located }: Capture,
  key = 1 + Math.floor(Math.random() * 0xffff),
): void {
  const mask = (key | (key << 16)) >>> 0;
  const seen = new Set<string>();
  for (const region of located) {
    const rewrite = REWRITES[`${region.part}.${region.name}`];
    // XOR twice would undo itself, so memory two parts share is rewritten once.
    const where = `${region.at.domain}:${region.at.offset}`;
    if (!rewrite || seen.has(where)) continue;
    seen.add(where);
    rewrite(viewOf(regions, region), mask, key);
  }
}

/** Where a 16-bit ID that `anonymizeGen3` XORs with the key sits, tried in this order. */
const KEY_PROBES = [
  { region: "player.identity", at: PLAYER.trainerId },
  { region: "party.party", at: PARTY_MON.otId },
];

/**
 * The key an anonymized sequence already uses, read back from its last frame. A trainer ID does
 * not change during a playthrough, so `key = previous ^ raw`. A later frame then reuses frame 0's
 * random key, and a byte that did not change in the game does not change in the file. Nothing
 * stores the key, so the original IDs stay hidden. The player's trainer ID is tried first, then
 * the lead party Pokémon's OT ID. Returns `undefined` when neither is in both captures or they
 * differ by nothing (a different save, or a sequence that was not anonymized). It is best effort:
 * if the lead Pokémon changed between captures and no trainer ID is declared, the party probe
 * returns a key that is not frame 0's. The frame is still anonymized, with a key of its own, and
 * only the file gets more patches.
 */
export function recoverGen3Key(
  { regions, located }: Capture,
  previous: readonly RecordedRegion[],
): number | undefined {
  for (const probe of KEY_PROBES) {
    const found = located.find(
      (region) => `${region.part}.${region.name}` === probe.region,
    );
    if (!found) continue;
    const at = found.at.offset + probe.at;
    const read = (from: readonly RecordedRegion[]): number | undefined => {
      const region = from.find(
        (r) =>
          r.domain === found.at.domain &&
          r.offset <= at &&
          at + 2 <= r.offset + r.bytes.length,
      );
      if (!region) return undefined;
      return new DataView(
        region.bytes.buffer,
        region.bytes.byteOffset,
        region.bytes.byteLength,
      ).getUint16(at - region.offset, true);
    };
    const now = read(regions);
    const before = read(previous);
    if (now === undefined || before === undefined) continue;
    // An empty party slot has no OT ID to compare, and `storedMon` leaves it alone.
    if (probe.region === "party.party" && (now === 0 || before === 0)) continue;
    const key = now ^ before;
    if (key !== 0) return key;
  }
  return undefined;
}
