import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { anonymize } from "../../src/fixture/anonymize";
import { runCapture } from "../../src/fixture/capture-cli";
import { fromBase64, loadFixture } from "../../src/fixture/file";
import { loadGolden } from "../../src/fixture/golden";
import { cfruDecoder } from "../../src/format/cfru";
import { BOX_RECORD } from "../../src/format/cfru/mon";
import { PARTY_MON, PLAYER } from "../../src/format/gen3/structs";
import firered from "../../src/profile/builtin/firered-us-1.0.json";
import radicalRed from "../../src/profile/builtin/radical-red-4.1.json";
import { loadProfiles } from "../../src/profile/registry";
import type { Profile } from "../../src/profile/schema";
import { boxMon, partyMon } from "../cfru/encode";
import { encodeText } from "../gen3/encode";

/** Radical Red ships with boxes off, and the box runs are part of what is rewritten. */
const profile = loadProfiles({
  builtin: [firered, { ...radicalRed, features: { boxes: true } }],
  user: [],
}).registry.get("radical-red-4.1") as Profile<"cfru">;

/** The OT ID and name `cfru/encode` gives every record. */
const OWNER = { id: 0x1a85_3039, name: "RED" };
const TID = OWNER.id & 0xffff;
const SID = OWNER.id >>> 16;
/** 10000, with the secret ID that keeps `tid ^ sid`. */
const STAND_IN = (((10000 ^ TID ^ SID) << 16) | 10000) >>> 0;
const ANON = [...encodeText("ANON", 7)];

const holds = (bytes: Uint8Array, part: Uint8Array): boolean =>
  Buffer.from(bytes).includes(Buffer.from(part));

const le16 = (value: number) => Uint8Array.of(value & 0xff, value >> 8);
const otName = Uint8Array.from(encodeText(OWNER.name, 3));

const expectAnonymous = (record: Uint8Array) => {
  const view = new DataView(record.buffer, record.byteOffset);
  expect(view.getUint32(PARTY_MON.otId, true)).toBe(STAND_IN);
  expect([...record.subarray(PARTY_MON.otName, PARTY_MON.otName + 7)]).toEqual(
    ANON,
  );
};

describe("anonymize cfru", () => {
  test("rewrites party records without touching the plain data after them", () => {
    const before = partyMon({ species: 277, moves: [33, 52] });
    const party = new Uint8Array(6 * PARTY_MON.size);
    party.set(before);
    const at = { domain: "ewram" as const, offset: 0 };

    anonymize(profile, {
      regions: [{ ...at, bytes: party }],
      located: [{ part: "party", name: "party", at, length: party.length }],
    });

    expectAnonymous(party);
    expect(party.slice(PARTY_MON.checksum, PARTY_MON.size)).toEqual(
      before.slice(PARTY_MON.checksum),
    );
    expect(party.subarray(PARTY_MON.size).every((b) => b === 0)).toBe(true);
  });

  test("rewrites the last record of every box run", () => {
    if (!cfruDecoder.boxes) throw new Error("CFRU boxes missing");

    const record = boxMon({ species: 1 });
    // Boxes 1-19 sit after the current box word in `gPokemonStorage`; the other runs are records only.
    const lastAt: Record<string, number> = {
      storage: 4 + (19 * 30 - 1) * BOX_RECORD.size,
    };
    const placed = Object.entries(cfruDecoder.boxes.regions(profile)).map(
      ([name, { length }], i) => {
        const bytes = new Uint8Array(length);
        const last = lastAt[name] ?? length - BOX_RECORD.size;
        bytes.set(record, last);
        return {
          name,
          bytes,
          last,
          at: { domain: "ewram" as const, offset: 0x10000 * i },
        };
      },
    );

    anonymize(profile, {
      regions: placed.map(({ at, bytes }) => ({ ...at, bytes })),
      located: placed.map(({ name, at, bytes }) => ({
        part: "boxes",
        name,
        at,
        length: bytes.length,
      })),
    });

    expect(placed.map((p) => p.name).sort()).toEqual([
      "block1",
      "block2",
      "extra",
      "storage",
    ]);
    for (const { bytes, last } of placed) {
      const after = bytes.subarray(last, last + BOX_RECORD.size);
      expectAnonymous(after);
      expect(after.slice(BOX_RECORD.species)).toEqual(
        record.slice(BOX_RECORD.species),
      );
    }
  });
});

describe("fixture:capture --anonymize on Radical Red", () => {
  let out: string;

  beforeEach(() => {
    out = mkdtempSync(join(tmpdir(), "capture-cfru-"));
  });
  afterEach(() => {
    rmSync(out, { recursive: true, force: true });
  });

  /** A trainer battle with the owner's one Pokémon out, at FireRed's addresses. */
  async function dumps(): Promise<string[]> {
    const ewram = new Uint8Array(0x40000);
    const iwram = new Uint8Array(0x8000);
    const work = new DataView(ewram.buffer);
    const fast = new DataView(iwram.buffer);

    fast.setUint32(0x500c, 0x0200_1000, true);
    fast.setUint32(0x5008, 0x0200_2000, true);
    ewram.set(encodeText(OWNER.name, PLAYER.nameLength), 0x1000);
    work.setUint32(0x1000 + PLAYER.trainerId, OWNER.id, true);

    const mon = partyMon({ species: 277 });
    ewram[0x24029] = 1;
    ewram.set(mon, 0x24284);
    ewram.set(mon, 0x2402c);

    iwram[0x30f0 + 0x439] = 2;
    work.setUint32(0x22b4c, 0x8, true);
    work.setUint16(0x23be4, 277, true);
    ewram.set(encodeText(OWNER.name, 8), 0x23be4 + 0x3c);
    work.setUint32(0x23be4 + 0x54, OWNER.id, true);
    work.setUint16(0x23be4 + 0x58, 277, true);

    await Bun.write(join(out, "ewram.bin"), ewram);
    await Bun.write(join(out, "iwram.bin"), iwram);
    return ["ewram", "iwram"].flatMap((domain) => [
      "--from-dump",
      `${domain}=${join(out, `${domain}.bin`)}`,
    ]);
  }

  const capture = async (slug: string, ...flags: string[]) => {
    const code = await runCapture(
      ["radical-red-4.1", slug, ...flags, ...(await dumps())],
      {
        outDir: out,
        print: () => {},
        endpoints: {
          mgba: { host: "127.0.0.1", port: 1 },
          retroarch: { host: "127.0.0.1", port: 1 },
        },
        pin: "mgba",
        connectTimeoutMs: 100,
      },
    );
    expect(code).toBe(0);
    const path = (suffix: string) =>
      join(out, "radical-red-4.1", `${slug}.${suffix}.json`);
    const fixture = await loadFixture(path("fixture"));
    const golden = await loadGolden(path("expected.draft"));
    return { fixture, resources: golden.resources };
  };

  test("leaves no owner name or ID in the fixture or golden", async () => {
    const leaks = ({
      fixture,
      resources,
    }: Awaited<ReturnType<typeof capture>>) => {
      const text = JSON.stringify(resources);
      return {
        name: fixture.regions.some((r) => holds(fromBase64(r.bytes), otName)),
        tid: fixture.regions.some((r) => holds(fromBase64(r.bytes), le16(TID))),
        sid: fixture.regions.some((r) => holds(fromBase64(r.bytes), le16(SID))),
        golden: [`"${OWNER.name}"`, String(TID), String(SID)].some((s) =>
          text.includes(s),
        ),
      };
    };
    const plain = await capture("plain");
    const anon = await capture("anon", "--anonymize");

    // The plain capture shows the search finds what it looks for.
    expect(leaks(plain)).toEqual({
      name: true,
      tid: true,
      sid: true,
      golden: true,
    });
    expect(Object.keys(anon.resources)).toEqual(
      expect.arrayContaining(["party", "player", "battle"]),
    );
    expect(anon.fixture.anonymized).toBe(true);
    expect(leaks(anon)).toEqual({
      name: false,
      tid: false,
      sid: false,
      golden: false,
    });
  });
});
