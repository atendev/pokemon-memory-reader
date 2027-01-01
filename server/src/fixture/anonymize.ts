import { RUNS } from "../format/cfru/box";
import { BOX_RECORD } from "../format/cfru/mon";
import { NAME_LENGTH } from "../format/gb/mon";
import * as gen1 from "../format/gen1/structs";
import * as gen2 from "../format/gen2/structs";
import {
  BOX_MON_SIZE,
  PARTY_MON,
  PLAYER,
  STORAGE,
} from "../format/gen3/structs";
import { declaredRegions } from "../format/registry";
import type { DataFormatId, Profile } from "../profile/schema";
import type { Capture, Located } from "./capture";
import type { RecordedRegion } from "./file";

/** "ANON" in the Gen 3 English charmap. */
const NAME = [0xbb, 0xc8, 0xc9, 0xc8];
/** "ANON" in the English charmap Gen 1 and Gen 2 share. */
const GB_NAME = [0x80, 0x8d, 0x8e, 0x8d];
const GB_TERMINATOR = 0x50;
/** What a capture holds in place of the owner's trainer ID, and of anyone else's. */
const OWNER_ID = 10000;
const OTHER_ID = 20000;

/** `struct BattlePokemon` (pokeemerald): the OT fields are stored in the clear here. */
const BATTLE_MON = { size: 0x58, otName: 0x3c, otNameSize: 8, otId: 0x54 };

const writeName = (view: DataView, at: number, length: number): void => {
  for (let i = 0; i < length; i++) view.setUint8(at + i, NAME[i] ?? 0xff);
};

const xor32 = (view: DataView, at: number, mask: number): void =>
  view.setUint32(at, (view.getUint32(at, true) ^ mask) >>> 0, true);

/**
 * The 32-bit Gen 3 ID, trainer ID low and secret ID high, that stands in for `otId`. The new
 * secret ID keeps `tid ^ sid`, and so shininess. `owner` is the player's ID as captured, and with
 * none every ID reads as the owner's.
 */
function gen3Id(otId: number, owner: number | undefined): number {
  const tid = owner === undefined || otId === owner ? OWNER_ID : OTHER_ID;
  const sid = tid ^ (otId & 0xffff) ^ (otId >>> 16);
  return ((sid << 16) | tid) >>> 0;
}

/** Writes the stand-in over the ID at `at` and returns the XOR of the old and new ones. */
function replaceId(
  view: DataView,
  at: number,
  owner: number | undefined,
): number {
  const before = view.getUint32(at, true);
  const after = gen3Id(before, owner);
  view.setUint32(at, after, true);
  return (before ^ after) >>> 0;
}

/**
 * Rewrites the OT fields a record starts with, which every Gen 3 and CFRU record shares. Returns
 * the XOR of the old and new IDs, or null for an empty slot. All a CFRU record needs, since it is
 * stored plain.
 */
function monHeader(
  view: DataView,
  at: number,
  owner: number | undefined,
): number | null {
  if (
    view.getUint32(at + PARTY_MON.personality, true) === 0 &&
    view.getUint32(at + PARTY_MON.otId, true) === 0
  )
    return null;
  const mask = replaceId(view, at + PARTY_MON.otId, owner);
  writeName(view, at + PARTY_MON.otName, PARTY_MON.otNameLength);
  return mask;
}

/**
 * A stored Gen 3 Pokémon. Its secure block is keyed by `otId ^ personality`, so what changed in the
 * ID goes over each of its words. The plain data and so the checksum stay as they were.
 */
function storedMon(
  view: DataView,
  at: number,
  owner: number | undefined,
): void {
  const mask = monHeader(view, at, owner);
  if (mask === null) return;
  for (let i = 0; i < PARTY_MON.secureSize; i += 4)
    xor32(view, at + PARTY_MON.secure + i, mask);
}

function battleMon(
  view: DataView,
  at: number,
  owner: number | undefined,
): void {
  if (view.getUint16(at, true) === 0) return;
  replaceId(view, at + BATTLE_MON.otId, owner);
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
 * IDs are replaced, not XORed with a key. Some IDs in memory are public, such as an in-game
 * trade's or the Gen 1 map data that shares the opponent's party, and one of them XORed would
 * give the key away. With no `owner` to compare against, every ID reads as the owner's.
 */
function gbId(view: DataView, at: number, owner: number | undefined): void {
  const own = owner === undefined || view.getUint16(at) === owner;
  view.setUint16(at, own ? OWNER_ID : OTHER_ID);
}

const gbNames = each(NAME_LENGTH, gbName);

/** `owner` is the player's trainer ID as captured. */
function gbRewrites(
  format: "gen1" | "gen2",
  owner: number | undefined,
): Rewrites {
  const { PARTY_MON: party, BOX } = format === "gen1" ? gen1 : gen2;
  const mons = each(party.size, (view, at) =>
    gbId(view, at + party.otId, owner),
  );
  /** Every slot, since slots past the count can still hold a Pokémon that has left. */
  const box: Rewrite = (view) => {
    for (let slot = 0; slot < BOX.slots; slot++) {
      gbId(view, BOX.mons + slot * BOX.monSize + party.otId, owner);
      gbName(view, BOX.otNames + slot * NAME_LENGTH);
    }
  };
  return {
    "player.name": (view) => gbName(view, 0),
    "player.id": (view) => view.setUint16(0, OWNER_ID),
    "party.mons": mons,
    "party.otNames": gbNames,
    "battle.playerParty": mons,
    // Gen 1 stamps the player's ID on the opponent's party too.
    "battle.enemyParty": mons,
    "boxes.current": box,
    ...Object.fromEntries(
      Array.from({ length: BOX.count }, (_, i) => [`boxes.box${i}`, box]),
    ),
  };
}

/** What each declared CFRU region holds that names the owner. */
function cfruRewrites(owner: number | undefined): Rewrites {
  const records = (stride: number): Rewrite =>
    each(stride, (view, at) => monHeader(view, at, owner));
  const gen3 = gen3Rewrites(owner);
  const party = records(PARTY_MON.size);
  const boxRun = records(BOX_RECORD.size);
  return {
    "player.identity": gen3["player.identity"],
    "battle.mons": gen3["battle.mons"],
    "party.party": party,
    "battle.enemyParty": party,
    // Boxes 1-19 sit inside `gPokemonStorage`, with box names and other data around them.
    "boxes.storage": (view) => {
      for (let i = 0; i < RUNS.extra * STORAGE.slotCount; i++)
        monHeader(view, STORAGE.boxes + i * BOX_RECORD.size, owner);
    },
    "boxes.extra": boxRun,
    "boxes.block1": boxRun,
    "boxes.block2": boxRun,
  };
}

/** What each declared Gen 3 region holds that names the owner. */
function gen3Rewrites(owner: number | undefined) {
  const mons = (
    stride: number,
    mon: (view: DataView, at: number, owner: number | undefined) => void,
  ): Rewrite => each(stride, (view, at) => mon(view, at, owner));
  return {
    "player.identity": (view) => {
      writeName(view, PLAYER.name, PLAYER.nameLength);
      replaceId(view, PLAYER.trainerId, owner);
    },
    "party.party": mons(PARTY_MON.size, storedMon),
    "battle.enemyParty": mons(PARTY_MON.size, storedMon),
    "battle.mons": mons(BATTLE_MON.size, battleMon),
    "boxes.storage": (view) => {
      for (let i = 0; i < STORAGE.boxCount * STORAGE.slotCount; i++)
        storedMon(view, STORAGE.boxes + i * BOX_MON_SIZE, owner);
    },
  } satisfies Rewrites;
}

/** The player's trainer ID in a capture, in Gen 3 with the secret ID above it. */
function ownerId(
  format: DataFormatId,
  { regions, located }: Capture,
): number | undefined {
  const gb = format === "gen1" || format === "gen2";
  const name = gb ? "id" : "identity";
  const found = located.find((r) => r.part === "player" && r.name === name);
  if (!found) return undefined;
  const view = viewOf(regions, found);
  return gb ? view.getUint16(0) : view.getUint32(PLAYER.trainerId, true);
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

function rewritesFor(format: DataFormatId, capture: Capture): Rewrites {
  switch (format) {
    case "gen1":
    case "gen2":
      return gbRewrites(format, ownerId(format, capture));
    case "gen3":
      return gen3Rewrites(ownerId(format, capture));
    case "cfru":
      return cfruRewrites(ownerId(format, capture));
  }
}

/** A rewrite under a name no decoder declares would never run, and leave the owner in the file. */
function assertDeclared(profile: Profile, rewrites: Rewrites): void {
  const { main, boxes } = declaredRegions(profile);
  const parts = [...main, ...boxes];
  for (const key of Object.keys(rewrites)) {
    const [part, name] = key.split(".") as [string, string];
    if (part === "boxes" && !profile.features.boxes) continue;
    const regions = parts.find((p) => p.part === part)?.regions;
    if (!regions || !(name in regions))
      throw new Error(
        `The anonymizer rewrites ${key}, which ${profile.id} doesn't declare`,
      );
  }
}

/**
 * Overwrites the player name, OT names and trainer IDs of a capture, in place (spec §12.4). Which
 * Pokémon are the player's own stays true. The same
 * memory always comes out the same, so a sequence only patches what changed in the game.
 */
export function anonymize(profile: Profile, capture: Capture): void {
  const rewrites = rewritesFor(profile.dataFormat, capture);
  assertDeclared(profile, rewrites);
  const seen = new Set<string>();
  for (const region of capture.located) {
    const rewrite = rewrites[`${region.part}.${region.name}`];
    // A second pass would read its own output, so memory two parts share is rewritten once.
    const where = `${region.at.domain}:${region.at.offset}`;
    if (!rewrite || seen.has(where)) continue;
    seen.add(where);
    rewrite(viewOf(capture.regions, region));
  }
}
