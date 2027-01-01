import { describe, expect, test } from "bun:test";
import { anonymize } from "../../src/fixture/anonymize";
import { Bytes } from "../../src/format/bytes";
import {
  BOX_MON_SIZE,
  PARTY_MON,
  PLAYER,
  readSecure,
  STORAGE,
} from "../../src/format/gen3/structs";
import { builtinProfiles } from "../../src/profile/builtin/index";
import { loadProfiles } from "../../src/profile/registry";
import type { Profile } from "../../src/profile/schema";
import { encodeMon } from "../gen3/encode";
import { TREECKO } from "../support/emerald-memory";

const emerald = loadProfiles({
  builtin: builtinProfiles,
  user: [],
}).registry.get("emerald-us-1.0") as Profile;

const TID = 12345;
const SID = 54321;
/** An in-game trade's OT ID, which anyone can look up. */
const TRADE = { tid: 38726, sid: 0 };
const ANON = [0xbb, 0xc8, 0xc9, 0xc8, 0xff];
const BATTLE_MON_SIZE = 0x58;

const otId = (bytes: Uint8Array, at: number) =>
  new DataView(bytes.buffer).getUint32(at, true);

const plainText = (mon: Uint8Array) => {
  const secure = readSecure(new Bytes(mon));
  return {
    ok: secure.checksumOk,
    parts: [secure.growth, secure.attacks, secure.evs, secure.misc].map((p) => [
      ...p.raw(),
    ]),
  };
};

interface Declared {
  readonly part: string;
  readonly name: string;
  readonly bytes: Uint8Array;
}

/** One capture region per rewrite, each in its own stretch of EWRAM. */
function run(...declared: Declared[]): void {
  const placed = declared.map((d, i) => ({
    ...d,
    at: { domain: "ewram" as const, offset: 0x10000 * i },
  }));
  anonymize(emerald, {
    regions: placed.map(({ at, bytes }) => ({ ...at, bytes })),
    located: placed.map(({ part, name, at, bytes }) => ({
      part,
      name,
      at,
      length: bytes.length,
    })),
  });
}

const identity = (tid: number, sid: number): Uint8Array => {
  const bytes = new Uint8Array(PLAYER.identitySize);
  const view = new DataView(bytes.buffer);
  view.setUint16(PLAYER.trainerId, tid, true);
  view.setUint16(PLAYER.secretId, sid, true);
  return bytes;
};

/** The ID that stands in for `trainer`'s, with its `tid ^ sid` and so its shininess kept. */
const standIn = (tid: number, trainer: { tid: number; sid: number }) =>
  (((tid ^ trainer.tid ^ trainer.sid) << 16) | tid) >>> 0;

const OWNER = standIn(10000, { tid: TID, sid: SID });

const expectRewritten = (before: Uint8Array, after: Uint8Array) => {
  expect(otId(after.slice(), PARTY_MON.otId)).toBe(OWNER);
  expect([...after.subarray(PARTY_MON.otName, PARTY_MON.otName + 5)]).toEqual(
    ANON,
  );
  expect(plainText(after.slice())).toEqual(plainText(before.slice()));
  expect(plainText(after.slice()).ok).toBe(true);
};

describe("anonymize gen3", () => {
  const mon = encodeMon({ ...TREECKO, tid: TID, sid: SID });
  const traded = encodeMon({ ...TREECKO, ...TRADE });

  /** A party of the owner's own Pokémon and an in-game trade. */
  const capture = (tid: number, sid: number) => {
    const player = identity(tid, sid);
    const party = new Uint8Array(6 * PARTY_MON.size);
    party.set(encodeMon({ ...TREECKO, tid, sid }));
    party.set(traded, PARTY_MON.size);
    run(
      { part: "player", name: "identity", bytes: player },
      { part: "party", name: "party", bytes: party },
    );
    return { player, party };
  };

  test("leaves nothing of the owner's ID to work out from an in-game trade's", () => {
    const { player, party } = capture(TID, SID);
    const after = party.subarray(PARTY_MON.size, 2 * PARTY_MON.size);

    expect(otId(party.slice(), PARTY_MON.otId)).toBe(OWNER);
    expect(new DataView(player.buffer).getUint32(PLAYER.trainerId, true)).toBe(
      OWNER,
    );
    expect(otId(after.slice(), PARTY_MON.otId)).toBe(standIn(20000, TRADE));
    expect(plainText(after.slice())).toEqual(plainText(traded.slice()));
    // Another owner with the same `tid ^ sid` leaves the very same bytes.
    expect(capture(TID ^ 0x1234, SID ^ 0x1234)).toEqual({ player, party });
  });

  test("rewrites a boxed Pokémon in the last slot and leaves empty slots zero", () => {
    const last = STORAGE.boxCount * STORAGE.slotCount - 1;
    const at = STORAGE.boxes + last * BOX_MON_SIZE;
    const storage = new Uint8Array(STORAGE.size);
    storage.set(mon.subarray(0, BOX_MON_SIZE), at);

    run(
      { part: "player", name: "identity", bytes: identity(TID, SID) },
      { part: "boxes", name: "storage", bytes: storage },
    );
    const after = storage;

    expectRewritten(
      mon.subarray(0, BOX_MON_SIZE),
      after.subarray(at, at + BOX_MON_SIZE),
    );
    expect(after.subarray(0, at).every((b) => b === 0)).toBe(true);
  });

  test("rewrites the enemy party", () => {
    const party = new Uint8Array(6 * PARTY_MON.size);
    party.set(mon, PARTY_MON.size);

    run({ part: "battle", name: "enemyParty", bytes: party });
    const after = party;

    expectRewritten(mon, after.subarray(PARTY_MON.size, 2 * PARTY_MON.size));
    expect(after.subarray(0, PARTY_MON.size).every((b) => b === 0)).toBe(true);
  });

  test("rewrites the OT fields of a battling Pokémon", () => {
    const mons = new Uint8Array(4 * BATTLE_MON_SIZE);
    const view = new DataView(mons.buffer);
    view.setUint16(0, 277, true);
    view.setUint32(0x54, ((SID << 16) | TID) >>> 0, true);

    run({ part: "battle", name: "mons", bytes: mons });
    const after = mons;

    expect(otId(after, 0x54)).toBe(OWNER);
    expect([...after.subarray(0x3c, 0x41)]).toEqual(ANON);
    expect(after.subarray(BATTLE_MON_SIZE).every((b) => b === 0)).toBe(true);
  });
});
