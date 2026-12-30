import { NAME_LENGTH } from "../format/gb/mon";
import * as gen1 from "../format/gen1/structs";
import * as gen2 from "../format/gen2/structs";
import {
  BOX_MON_SIZE,
  PARTY_MON,
  PLAYER,
  STORAGE,
} from "../format/gen3/structs";
import type { DataFormatId } from "../profile/schema";
import type { Capture, Located } from "./capture";
import type { RecordedRegion } from "./file";

/** "ANON" in the Gen 3 English charmap. */
const NAME = [0xbb, 0xc8, 0xc9, 0xc8];
/** "ANON" in the English charmap Gen 1 and Gen 2 share. */
const GB_NAME = [0x80, 0x8d, 0x8e, 0x8d];
const GB_TERMINATOR = 0x50;
/** What a Gen 1 or Gen 2 capture holds in place of the owner's trainer ID, and of anyone else's. */
const GB_OWNER_ID = 10000;
const GB_OTHER_ID = 20000;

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

/** An all-zero buffer holds no name. */
function gbName(view: DataView, at: number): void {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + at, NAME_LENGTH);
  if (bytes.every((byte) => byte === 0)) return;
  bytes.fill(GB_TERMINATOR);
  bytes.set(GB_NAME);
}

type Rewrite = (view: DataView) => void;
type Rewrites = Readonly<Record<string, Rewrite>>;

const each =
  (stride: number, entry: (view: DataView, at: number) => void): Rewrite =>
  (view) => {
    for (let at = 0; at + stride <= view.byteLength; at += stride)
      entry(view, at);
  };

/**
 * Gen 1 and Gen 2 IDs are replaced, not XORed with a key. Some IDs in memory are public, such as
 * an in-game trade's or the map data that shares the opponent's party, and one of them XORed
 * would give the key away. Nothing in these games is computed from an ID. With no `owner` to
 * compare against, every ID reads as the owner's.
 */
function gbId(view: DataView, at: number, owner: number | undefined): void {
  const own = owner === undefined || view.getUint16(at) === owner;
  view.setUint16(at, own ? GB_OWNER_ID : GB_OTHER_ID);
}

const gbNames = each(NAME_LENGTH, gbName);

/** `owner` is the player's trainer ID as captured. */
function gen1Rewrites(owner: number | undefined): Rewrites {
  const mons = each(gen1.PARTY_MON.size, (view, at) =>
    gbId(view, at + gen1.PARTY_MON.otId, owner),
  );
  /** Every slot, since slots past the count can still hold a Pokémon that has left. */
  const box: Rewrite = (view) => {
    const { mons, monSize, slots, otNames } = gen1.BOX;
    for (let slot = 0; slot < slots; slot++) {
      gbId(view, mons + slot * monSize + gen1.PARTY_MON.otId, owner);
      gbName(view, otNames + slot * NAME_LENGTH);
    }
  };
  return {
    "player.name": (view) => gbName(view, 0),
    "player.id": (view) => view.setUint16(0, GB_OWNER_ID),
    "party.mons": mons,
    "party.otNames": gbNames,
    "battle.playerParty": mons,
    // The game stamps the player's ID on the opponent's party too.
    "battle.enemyParty": mons,
    "boxes.current": box,
    ...Object.fromEntries(
      Array.from({ length: gen1.BOX.count }, (_, i) => [
        `boxes.box${i + 1}`,
        box,
      ]),
    ),
  };
}

const GEN2_REWRITES: Rewrites = {
  "party.mons": each(gen2.PARTY_MON.size, (view, at) =>
    gbId(view, at + gen2.PARTY_MON.otId, undefined),
  ),
  "party.otNames": gbNames,
};

/** What each declared Gen 3 region holds that names the owner. */
function gen3Rewrites(key: number): Rewrites {
  const mask = (key | (key << 16)) >>> 0;
  const mons = (
    stride: number,
    mon: (view: DataView, at: number, mask: number) => void,
  ): Rewrite => each(stride, (view, at) => mon(view, at, mask));
  return {
    "player.identity": (view) => {
      writeName(view, PLAYER.name, PLAYER.nameLength);
      for (const at of [PLAYER.trainerId, PLAYER.secretId])
        view.setUint16(at, view.getUint16(at, true) ^ key, true);
    },
    "party.party": mons(PARTY_MON.size, storedMon),
    "battle.enemyParty": mons(PARTY_MON.size, storedMon),
    "battle.mons": mons(BATTLE_MON.size, battleMon),
    "boxes.storage": (view) => {
      for (let i = 0; i < STORAGE.boxCount * STORAGE.slotCount; i++)
        storedMon(view, STORAGE.boxes + i * BOX_MON_SIZE, mask);
    },
  };
}

const ANONYMIZABLE = ["gen1", "gen2", "gen3"] as const;

export type AnonymizableFormat = (typeof ANONYMIZABLE)[number];

export const canAnonymize = (
  format: DataFormatId,
): format is AnonymizableFormat =>
  (ANONYMIZABLE as readonly DataFormatId[]).includes(format);

/** The player's trainer ID in a Gen 1 capture. */
function gen1Owner({ regions, located }: Capture): number | undefined {
  const id = located.find((r) => r.part === "player" && r.name === "id");
  return id && viewOf(regions, id).getUint16(0);
}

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
 * Overwrites the player name, OT names and trainer IDs of a capture, in place (spec §12.4). Which
 * Pokémon are the player's own stays true, except in Gen 2, which captures no player ID. In
 * Gen 3 every trainer ID and secret ID is XORed with the same `key`, so `tid ^ sid` and with it
 * shininess hold.
 */
export function anonymize(
  format: AnonymizableFormat,
  capture: Capture,
  key = 1 + Math.floor(Math.random() * 0xffff),
): void {
  const rewrites =
    format === "gen3"
      ? gen3Rewrites(key)
      : format === "gen2"
        ? GEN2_REWRITES
        : gen1Rewrites(gen1Owner(capture));
  const seen = new Set<string>();
  for (const region of capture.located) {
    const rewrite = rewrites[`${region.part}.${region.name}`];
    // XOR twice would undo itself, so memory two parts share is rewritten once.
    const where = `${region.at.domain}:${region.at.offset}`;
    if (!rewrite || seen.has(where)) continue;
    seen.add(where);
    rewrite(viewOf(capture.regions, region));
  }
}

/** Where a 16-bit ID that Gen 3 XORs with the key sits, tried in this order. */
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
