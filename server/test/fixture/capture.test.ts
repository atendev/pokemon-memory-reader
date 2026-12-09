import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Domain } from "@pokemon-memory-reader/internal/memory";
import { runCapture } from "../../src/fixture/capture-cli";
import { decodeFixture } from "../../src/fixture/decode";
import { loadFixture } from "../../src/fixture/file";
import { assertGolden, loadGolden } from "../../src/fixture/golden";
import { FakeBridge, GBA_GAME } from "../bridge/fake-bridge";
import { emeraldMemory, serve, TREECKO } from "../support/emerald-memory";

const IDENTITY = 0x1000;
const SAVE_BLOCK_1 = 0x2000;
const TID = 12345;
const SID = 6789;

const pointerWord = (memory: Uint8Array, offset: number, value: number) =>
  new DataView(memory.buffer).setUint32(offset, value, true);

/** Emerald memory with a player: the save block pointers set and "BRENDAN" in SaveBlock2. */
function memoryWithPlayer(): Record<Domain, Uint8Array> {
  const memory = emeraldMemory([TREECKO]);
  pointerWord(memory.iwram, 0x5d8c, 0x02000000 + SAVE_BLOCK_1);
  pointerWord(memory.iwram, 0x5d90, 0x02000000 + IDENTITY);
  // "BRENDAN" in the English charmap.
  memory.ewram.set([0xbc, 0xcc, 0xbf, 0xc8, 0xbe, 0xbb, 0xc8, 0xff], IDENTITY);
  const view = new DataView(memory.ewram.buffer);
  view.setUint16(IDENTITY + 0x0a, TID, true);
  view.setUint16(IDENTITY + 0x0c, SID, true);
  return memory;
}

let out: string;
let bridge: FakeBridge;
let memory: Record<Domain, Uint8Array>;
let lines: string[];

beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), "capture-"));
  memory = memoryWithPlayer();
  lines = [];
  bridge = new FakeBridge();
  bridge.onRead = (read, socket) =>
    bridge.reply(socket, read.id, serve(memory, read.ranges));
  bridge.game = { ...GBA_GAME, crc32: "1f1c08fb" };
  bridge.start();
});

afterEach(() => {
  bridge.stop();
  rmSync(out, { recursive: true, force: true });
});

const capture = (...argv: string[]) =>
  runCapture(argv, {
    outDir: out,
    print: (line) => lines.push(line),
    endpoints: {
      mgba: { host: "127.0.0.1", port: bridge.port },
      retroarch: { host: "127.0.0.1", port: 1 },
    },
    pin: "mgba",
    connectTimeoutMs: 2000,
  });

const fixturePath = (slug: string, suffix = "fixture") =>
  join(out, "emerald-us-1.0", `${slug}.${suffix}.json`);

describe("fixture capture against the fake bridge", () => {
  test("writes a fixture and a draft golden that replay to the same party", async () => {
    expect(await capture("emerald-us-1.0", "one-mon")).toBe(0);

    const fixture = await loadFixture(fixturePath("one-mon"));
    expect(fixture.adapter).toBe("mgba");
    expect(fixture.emulator.name).toBe("FakeEmu");
    expect(fixture.anonymized).toBe(false);
    expect([...new Set(fixture.regions.map((r) => r.domain))].sort()).toEqual([
      "ewram",
      "iwram",
    ]);

    const golden = await loadGolden(fixturePath("one-mon", "expected.draft"));
    expect(golden.verified).toEqual([]);
    expect(golden.resources.party).toMatchObject({
      pokemon: [{ nickname: "LEAFY", level: 5, hp: 19 }],
    });
    expect(golden.resources.player).toMatchObject({
      name: "BRENDAN",
      trainerId: TID,
    });
    assertGolden(golden, (await decodeFixture(fixture)).resources);
    expect(lines.join("\n")).toContain("LEAFY");
    expect(readdirSync(join(out, "emerald-us-1.0")).sort()).toEqual([
      "one-mon.expected.draft.json",
      "one-mon.fixture.json",
    ]);
  });

  test("--anonymize replaces names and IDs and keeps the mon readable and its shininess", async () => {
    expect(await capture("emerald-us-1.0", "plain")).toBe(0);
    expect(await capture("emerald-us-1.0", "anon", "--anonymize")).toBe(0);

    const plain = await loadGolden(fixturePath("plain", "expected.draft"));
    const anon = await loadGolden(fixturePath("anon", "expected.draft"));
    expect((await loadFixture(fixturePath("anon"))).anonymized).toBe(true);
    // biome-ignore lint/suspicious/noExplicitAny: a golden's resources are untyped JSON.
    const view = (g: typeof anon) => g.resources as any;
    const [before] = view(plain).party.pokemon;
    const [after] = view(anon).party.pokemon;

    expect(after.nickname).toBe("LEAFY");
    expect(after.species).toEqual(before.species);
    expect(after.shiny).toBe(before.shiny);
    expect(after.ot.name).toBe("ANON");
    expect(after.ot.id).not.toBe(TID);
    expect(after.ot.id ^ after.ot.secretId).toBe(TID ^ SID);
    expect(view(anon).player.name).toBe("ANON");
    expect(view(anon).player.trainerId).toBe(after.ot.id);
    expect(view(anon).player.secretId).toBe(after.ot.secretId);
  });

  test("a null pointer skips the resource that needs it and keeps the rest", async () => {
    pointerWord(memory.iwram, 0x5d90, 0);
    expect(await capture("emerald-us-1.0", "no-save")).toBe(0);
    const golden = await loadGolden(fixturePath("no-save", "expected.draft"));
    expect(golden.resources.party).toBeDefined();
    expect(golden.resources.player).toBeUndefined();
    expect(lines.join("\n")).toContain("player");
  });

  test("refuses a ROM that isn't the profile asked for and writes nothing", async () => {
    expect(await capture("firered-us-1.0", "wrong-rom")).toBe(1);
    expect(lines.join("\n")).toContain("emerald-us-1.0");
    expect(readdirSync(out)).toEqual([]);
  });

  test("says so when no emulator answers", async () => {
    bridge.stop();
    expect(await capture("emerald-us-1.0", "nobody")).toBe(1);
    expect(lines.join("\n")).toContain("No emulator");
    expect(readdirSync(out)).toEqual([]);
  });

  test.each([
    [["emerald-us-1.0"]],
    [["emerald-us-1.0", "Bad_Slug"]],
    [["no-such-profile", "slug"]],
    [["emerald-us-1.0", "slug", "--from-dump", "rom=x.bin"]],
    [["emerald-us-1.0", "slug", "--from-dump", "ewram="]],
    [["emerald-us-1.0", "slug", "--append"]],
  ])("refuses the arguments %p", async (argv) => {
    expect(await capture(...argv)).toBe(2);
    expect(readdirSync(out)).toEqual([]);
  });

  test("--from-dump captures from flat domain files with no emulator", async () => {
    const dumps = mkdtempSync(join(tmpdir(), "dumps-"));
    try {
      for (const domain of ["ewram", "iwram"] as const)
        writeFileSync(join(dumps, domain), memory[domain]);
      bridge.stop();
      expect(
        await capture(
          "emerald-us-1.0",
          "dumped",
          "--from-dump",
          `ewram=${join(dumps, "ewram")}`,
          "--from-dump",
          `iwram=${join(dumps, "iwram")}`,
        ),
      ).toBe(0);
      const fixture = await loadFixture(fixturePath("dumped"));
      expect(fixture.adapter).toBe("dump");
      const { resources } = await decodeFixture(fixture);
      expect(resources.party).toMatchObject({
        pokemon: [{ nickname: "LEAFY" }],
      });
    } finally {
      rmSync(dumps, { recursive: true, force: true });
    }
  });
});
