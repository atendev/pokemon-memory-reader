import { describe, expect, test } from "bun:test";
import { anonymize } from "../../src/fixture/anonymize";
import { Bytes } from "../../src/format/bytes";
import {
  BOX_MON_SIZE,
  PARTY_MON,
  readSecure,
  STORAGE,
} from "../../src/format/gen3/structs";
import { encodeMon } from "../gen3/encode";
import { TREECKO } from "../support/emerald-memory";

const KEY = 0x1234;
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

/** One capture region per rewrite, each in its own stretch of EWRAM. */
function run(name: string, part: string, bytes: Uint8Array): Uint8Array {
  anonymize(
    "gen3",
    {
      regions: [{ domain: "ewram", offset: 0x100, bytes }],
      located: [
        {
          part,
          name,
          at: { domain: "ewram", offset: 0x100 },
          length: bytes.length,
        },
      ],
    },
    KEY,
  );
  return bytes;
}

const expectRewritten = (before: Uint8Array, after: Uint8Array) => {
  expect(otId(after.slice(), PARTY_MON.otId)).toBe(
    (otId(before.slice(), PARTY_MON.otId) ^ ((KEY << 16) | KEY)) >>> 0,
  );
  expect([...after.subarray(PARTY_MON.otName, PARTY_MON.otName + 5)]).toEqual(
    ANON,
  );
  expect(plainText(after.slice())).toEqual(plainText(before.slice()));
  expect(plainText(after.slice()).ok).toBe(true);
};

describe("anonymize gen3", () => {
  const mon = encodeMon(TREECKO);

  test("rewrites a boxed Pokémon in the last slot and leaves empty slots zero", () => {
    const last = STORAGE.boxCount * STORAGE.slotCount - 1;
    const at = STORAGE.boxes + last * BOX_MON_SIZE;
    const storage = new Uint8Array(STORAGE.size);
    storage.set(mon.subarray(0, BOX_MON_SIZE), at);

    const after = run("storage", "boxes", storage);

    expectRewritten(
      mon.subarray(0, BOX_MON_SIZE),
      after.subarray(at, at + BOX_MON_SIZE),
    );
    expect(after.subarray(0, at).every((b) => b === 0)).toBe(true);
  });

  test("rewrites the enemy party", () => {
    const party = new Uint8Array(6 * PARTY_MON.size);
    party.set(mon, PARTY_MON.size);

    const after = run("enemyParty", "battle", party);

    expectRewritten(mon, after.subarray(PARTY_MON.size, 2 * PARTY_MON.size));
    expect(after.subarray(0, PARTY_MON.size).every((b) => b === 0)).toBe(true);
  });

  test("rewrites the OT fields of a battling Pokémon", () => {
    const mons = new Uint8Array(4 * BATTLE_MON_SIZE);
    const view = new DataView(mons.buffer);
    view.setUint16(0, 277, true);
    view.setUint32(0x54, 0x1a853039, true);

    const after = run("mons", "battle", mons);

    expect(otId(after, 0x54)).toBe((0x1a853039 ^ 0x12341234) >>> 0);
    expect([...after.subarray(0x3c, 0x41)]).toEqual(ANON);
    expect(after.subarray(BATTLE_MON_SIZE).every((b) => b === 0)).toBe(true);
  });
});

describe("anonymize gen1", () => {
  test("leaves a filler trainer ID alone, since XORing it would reveal the key", () => {
    for (const filler of [0x00, 0xff]) {
      const bytes = new Uint8Array(2).fill(filler);
      anonymize(
        "gen1",
        {
          regions: [{ domain: "wram", offset: 0, bytes }],
          located: [
            {
              part: "player",
              name: "id",
              at: { domain: "wram", offset: 0 },
              length: 2,
            },
          ],
        },
        KEY,
      );
      expect([...bytes]).toEqual([filler, filler]);
    }
  });
});
