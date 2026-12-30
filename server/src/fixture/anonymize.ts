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

/**
 * A Gen 1 or Gen 2 trainer ID. Zero and 0xFFFF are what never-written memory holds, and XORing
 * either would put the key itself in the file.
 */
function gbId(view: DataView, at: number, key: number): void {
  const id = view.getUint16(at);
  if (id !== 0 && id !== 0xffff) view.setUint16(at, id ^ key);
}

/** An all-zero buffer holds no name. */
function gbName(view: DataView, at: number): void {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + at, NAME_LENGTH);
  if (bytes.every((byte) => byte === 0)) return;
  bytes.fill(GB_TERMINATOR);
  bytes.set(GB_NAME);
}

type Rewrite = (view: DataView, key: number) => void;

const each =
  (
    start: number,
    stride: number,
    entry: (view: DataView, at: number, key: number) => void,
  ): Rewrite =>
  (view, key) => {
    for (let at = start; at + stride <= view.byteLength; at += stride)
      entry(view, at, key);
  };

const gen3Mask = (key: number): number => (key | (key << 16)) >>> 0;

const gen3Mons = (
  stride: number,
  mon: (view: DataView, at: number, mask: number) => void,
): Rewrite => each(0, stride, (view, at, key) => mon(view, at, gen3Mask(key)));

const gbNames: Rewrite = each(0, NAME_LENGTH, gbName);

const gen1Mons: Rewrite = each(0, gen1.PARTY_MON.size, (view, at, key) =>
  gbId(view, at + gen1.PARTY_MON.otId, key),
);

/** Every slot, since slots past the count can still hold a Pokémon that has left. */
const gen1Box: Rewrite = (view, key) => {
  const { mons, monSize, slots, otNames } = gen1.BOX;
  for (let slot = 0; slot < slots; slot++) {
    gbId(view, mons + slot * monSize + gen1.PARTY_MON.otId, key);
    gbName(view, otNames + slot * NAME_LENGTH);
  }
};

interface Anonymizer {
  /** What each declared region holds that names the owner, keyed by `part.region`. */
  readonly rewrites: Readonly<Record<string, Rewrite>>;
  /** Where a 16-bit ID that is XORed with the key sits, tried in this order. */
  readonly keyProbes: readonly { region: string; at: number }[];
  readonly littleEndian: boolean;
}

const ANONYMIZERS = {
  gen1: {
    rewrites: {
      "player.name": (view) => gbName(view, 0),
      "player.id": (view, key) => gbId(view, 0, key),
      "party.mons": gen1Mons,
      "party.otNames": gbNames,
      "battle.playerParty": gen1Mons,
      // The game stamps the player's ID on the opponent's party too.
      "battle.enemyParty": gen1Mons,
      "boxes.current": gen1Box,
      ...Object.fromEntries(
        Array.from({ length: gen1.BOX.count }, (_, i) => [
          `boxes.box${i + 1}`,
          gen1Box,
        ]),
      ),
    },
    keyProbes: [
      { region: "player.id", at: 0 },
      { region: "party.mons", at: gen1.PARTY_MON.otId },
    ],
    littleEndian: false,
  },
  gen2: {
    rewrites: {
      "party.mons": each(0, gen2.PARTY_MON.size, (view, at, key) =>
        gbId(view, at + gen2.PARTY_MON.otId, key),
      ),
      "party.otNames": gbNames,
    },
    keyProbes: [{ region: "party.mons", at: gen2.PARTY_MON.otId }],
    littleEndian: false,
  },
  gen3: {
    rewrites: {
      "player.identity": (view, key) => {
        writeName(view, PLAYER.name, PLAYER.nameLength);
        for (const at of [PLAYER.trainerId, PLAYER.secretId])
          view.setUint16(at, view.getUint16(at, true) ^ key, true);
      },
      "party.party": gen3Mons(PARTY_MON.size, storedMon),
      "battle.enemyParty": gen3Mons(PARTY_MON.size, storedMon),
      "battle.mons": gen3Mons(BATTLE_MON.size, battleMon),
      "boxes.storage": (view, key) => {
        for (let i = 0; i < STORAGE.boxCount * STORAGE.slotCount; i++)
          storedMon(view, STORAGE.boxes + i * BOX_MON_SIZE, gen3Mask(key));
      },
    },
    keyProbes: [
      { region: "player.identity", at: PLAYER.trainerId },
      { region: "party.party", at: PARTY_MON.otId },
    ],
    littleEndian: true,
  },
} satisfies Partial<Record<DataFormatId, Anonymizer>>;

export type AnonymizableFormat = keyof typeof ANONYMIZERS;

export const canAnonymize = (
  format: DataFormatId,
): format is AnonymizableFormat => format in ANONYMIZERS;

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
 * Overwrites the player name, OT names and trainer IDs of a capture, in place (spec §12.4).
 * Every trainer ID and secret ID is XORed with the same `key`, so which Pokémon are the player's
 * own stays true, and in Gen 3 `tid ^ sid` and with it shininess hold.
 */
export function anonymize(
  format: AnonymizableFormat,
  { regions, located }: Capture,
  key = 1 + Math.floor(Math.random() * 0xffff),
): void {
  const { rewrites }: Anonymizer = ANONYMIZERS[format];
  const seen = new Set<string>();
  for (const region of located) {
    const rewrite = rewrites[`${region.part}.${region.name}`];
    // XOR twice would undo itself, so memory two parts share is rewritten once.
    const where = `${region.at.domain}:${region.at.offset}`;
    if (!rewrite || seen.has(where)) continue;
    seen.add(where);
    rewrite(viewOf(regions, region), key);
  }
}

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
export function recoverKey(
  format: AnonymizableFormat,
  { regions, located }: Capture,
  previous: readonly RecordedRegion[],
): number | undefined {
  const { keyProbes, littleEndian }: Anonymizer = ANONYMIZERS[format];
  for (const probe of keyProbes) {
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
      ).getUint16(at - region.offset, littleEndian);
    };
    const now = read(regions);
    const before = read(previous);
    if (now === undefined || before === undefined) continue;
    // An empty party slot has no OT ID to compare, and the rewrites leave it alone.
    if (probe.region.startsWith("party.") && (now === 0 || before === 0))
      continue;
    const key = now ^ before;
    if (key !== 0) return key;
  }
  return undefined;
}
