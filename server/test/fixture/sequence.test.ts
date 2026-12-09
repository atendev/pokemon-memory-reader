import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SliceAdapter } from "../../src/adapter/memory";
import { decodeSequence } from "../../src/fixture/decode";
import { SEQUENCE_MAX_BYTES, toBase64 } from "../../src/fixture/file";
import {
  assertSequenceGolden,
  loadSequenceGolden,
} from "../../src/fixture/golden";
import {
  diffPatches,
  type FrameState,
  frameStates,
  loadSequence,
  PATCH_MERGE_GAP,
  parseSequence,
  type SequenceFile,
  sequenceBytes,
  serializeSequence,
  startSequence,
} from "../../src/fixture/sequence";
import {
  type DumpCapture,
  dumpCapture,
  PROFILE,
} from "../support/dump-capture";
import { emeraldMemory, TREECKO } from "../support/emerald-memory";
import { withMutatedFrame } from "../support/mutated-frames";

const frame0 = () => emeraldMemory([TREECKO]);
const hurt = () => emeraldMemory([{ ...TREECKO, hp: 11 }]);
const twoMons = () =>
  emeraldMemory([TREECKO, { ...TREECKO, nickname: "SPROUT", hp: 7 }]);

let fx: DumpCapture;
beforeEach(() => {
  fx = dumpCapture();
});
afterEach(() => fx.cleanup());

const seqPath = (slug: string) => fx.path(`${slug}.sequence.json`);
const draftPath = (slug: string) =>
  fx.path(`${slug}.sequence.expected.draft.json`);

/** Every file under the profile folder with its text, for "nothing was written" checks. */
const snapshot = (): Record<string, string> => {
  const dir = join(fx.out, PROFILE);
  let names: string[] = [];
  try {
    names = readdirSync(dir).sort();
  } catch {}
  return Object.fromEntries(
    names.map((n) => [n, readFileSync(join(dir, n), "utf8")]),
  );
};

/** A three-frame sequence on disk: frame 0, then a hurt Treecko, then two mons. */
async function threeFrames(slug = "walk"): Promise<SequenceFile> {
  const append = (memory: ReturnType<typeof frame0>, ...extra: string[]) =>
    fx.capture(memory, slug, "--append", ...extra);
  expect(await append(frame0(), "--description", "intro")).toBe(0);
  expect(await append(hurt())).toBe(0);
  expect(await append(twoMons(), "--description", "caught one")).toBe(0);
  return loadSequence(seqPath(slug));
}

describe("a sequence file", () => {
  test("round-trips through its own text", async () => {
    const sequence = await threeFrames();
    expect(parseSequence(serializeSequence(sequence))).toEqual(sequence);
    expect(sequence.frames.map((f) => f.description)).toEqual([
      "intro",
      "frame 1",
      "caught one",
    ]);
  });

  test("frame 0 holds the regions and later frames hold only patches", async () => {
    const { frames } = await threeFrames();
    expect(frames[0]?.regions?.length).toBeGreaterThan(0);
    expect(frames[0]?.patches).toBeUndefined();
    for (const frame of frames.slice(1)) {
      expect(frame.regions).toBeUndefined();
      expect(frame.patches?.length).toBeGreaterThan(0);
    }
    const hurtBytes = (frames[1]?.patches ?? []).reduce(
      (n, p) => n + p.length,
      0,
    );
    expect(hurtBytes).toBeLessThan(40);
  });

  test("replays frame by frame to the memory it was captured from", async () => {
    const states = frameStates(await threeFrames());
    const partyCount = (state: FrameState) => {
      const home = state.find(
        (r) =>
          r.domain === "ewram" &&
          r.offset <= 0x244e9 &&
          0x244e9 < r.offset + r.bytes.length,
      );
      return home?.bytes[0x244e9 - home.offset];
    };
    expect(states).toHaveLength(3);
    expect(states.map(partyCount)).toEqual([1, 1, 2]);
  });

  test("a sha256 mismatch fails the load and names the frame", async () => {
    await threeFrames();
    const json = JSON.parse(readFileSync(seqPath("walk"), "utf8"));
    json.frames[1].sha256 = "0".repeat(64);
    expect(() => parseSequence(JSON.stringify(json), "walk")).toThrow(
      /frame 1 \(frame 1\) does not match its sha256/,
    );
    const patched = JSON.parse(readFileSync(seqPath("walk"), "utf8"));
    const patch = patched.frames[1].patches[0];
    patch.bytes = toBase64(new Uint8Array(patch.length).fill(0xee));
    writeFileSync(seqPath("walk"), JSON.stringify(patched));
    await expect(loadSequence(seqPath("walk"))).rejects.toThrow(
      /does not match its sha256/,
    );
  });

  test("a patch outside frame 0's regions or in the rom domain is refused", async () => {
    await threeFrames();
    const base = JSON.parse(readFileSync(seqPath("walk"), "utf8"));
    const rom = structuredClone(base);
    rom.frames[1].patches[0].domain = "rom";
    expect(() => parseSequence(JSON.stringify(rom))).toThrow();
    const outside = structuredClone(base);
    outside.frames[1].patches[0].offset = 0x3ffff;
    expect(() => parseSequence(JSON.stringify(outside))).toThrow();
  });
});

describe("diffPatches", () => {
  const region = (bytes: Uint8Array): FrameState => [
    { domain: "ewram", offset: 100, bytes },
  ];
  const changed = (...at: number[]) => {
    const after = new Uint8Array(200);
    for (const i of at) after[i] = 9;
    return diffPatches(region(new Uint8Array(200)), region(after));
  };

  test("joins two changes less than the merge gap apart into one patch", () => {
    const patches = changed(10, 10 + PATCH_MERGE_GAP);
    expect(patches).toHaveLength(1);
    expect(patches[0]).toMatchObject({
      domain: "ewram",
      offset: 110,
      length: PATCH_MERGE_GAP + 1,
    });
  });

  test("splits two changes a full merge gap apart", () => {
    const patches = changed(10, 10 + PATCH_MERGE_GAP + 1);
    expect(patches.map((p) => [p.offset, p.length])).toEqual([
      [110, 1],
      [110 + PATCH_MERGE_GAP + 1, 1],
    ]);
  });

  test("an unchanged state has no patches", () => {
    expect(changed()).toEqual([]);
  });
});

describe("replay", () => {
  test("advance() walks the frames and throws past the last", async () => {
    const adapter = new SliceAdapter(await threeFrames());
    expect([adapter.frame, adapter.frameCount]).toEqual([0, 3]);
    adapter.advance();
    adapter.advance();
    expect(adapter.frame).toBe(2);
    expect(() => adapter.advance()).toThrow(/past the last frame/);
    expect(adapter.frame).toBe(2);
  });

  test("a read outside the current frame's regions throws", async () => {
    const adapter = new SliceAdapter(await threeFrames());
    await expect(
      adapter.read([{ domain: "ewram", offset: 0, length: 4 }]),
    ).rejects.toThrow();
  });

  test("decodes each frame, carrying on from the one before", async () => {
    const decoded = await decodeSequence(await threeFrames());
    const partySize = (i: number) => {
      const party = decoded[i]?.resources.party as
        | { pokemon: unknown[] }
        | undefined;
      return party?.pokemon.length;
    };
    expect([0, 1, 2].map(partySize)).toEqual([1, 1, 2]);
  });

  test("a mutated intro frame is built at replay time and never reaches disk", async () => {
    const sequence = await threeFrames();
    const before = snapshot();
    const mutated = withMutatedFrame(sequence, 0, (regions) => {
      for (const r of regions) if (r.domain === "ewram") r.bytes.fill(0xff);
    });
    expect(mutated.states).toHaveLength(sequence.frames.length + 1);
    const real = await decodeSequence(sequence);
    const decoded = await decodeSequence(mutated, PROFILE);
    expect(decoded).toHaveLength(real.length + 1);
    expect(JSON.stringify(decoded[0])).not.toBe(JSON.stringify(decoded[1]));
    // The real frames decode as they did without the mutated one in front.
    expect(decoded[1]?.resources.party).toEqual(real[0]?.resources.party);
    expect(snapshot()).toEqual(before);
    expect(await loadSequence(seqPath("walk"))).toEqual(sequence);
  });
});

describe("fixture:capture --append", () => {
  test("creates frame 0 and a draft golden with one frame", async () => {
    expect(await fx.capture(frame0(), "walk", "--append")).toBe(0);
    const sequence = await loadSequence(seqPath("walk"));
    expect(sequence.frames).toHaveLength(1);
    expect(sequence.frames[0]?.regions).toBeDefined();
    expect(sequence.adapter).toBe("dump");
    const draft = await loadSequenceGolden(draftPath("walk"));
    expect(draft.frames).toHaveLength(1);
    expect(draft.verified).toEqual([]);
    expect(readdirSync(join(fx.out, PROFILE)).sort()).toEqual([
      "walk.sequence.expected.draft.json",
      "walk.sequence.json",
    ]);
  });

  test("adds patch frames and rewrites the draft for every frame", async () => {
    await threeFrames();
    const draft = await loadSequenceGolden(draftPath("walk"));
    expect(draft.frames).toHaveLength(3);
    const decoded = await decodeSequence(await loadSequence(seqPath("walk")));
    expect(draft.frames.map((f) => f.resources)).toEqual(
      JSON.parse(JSON.stringify(decoded.map((d) => d.resources))),
    );
  });

  test("a capture that changes nothing adds a frame with no patches", async () => {
    await fx.capture(frame0(), "walk", "--append");
    expect(await fx.capture(frame0(), "walk", "--append")).toBe(0);
    const sequence = await loadSequence(seqPath("walk"));
    expect(sequence.frames[1]?.patches ?? []).toEqual([]);
  });

  test("--anonymize applies to every appended frame and the file records it", async () => {
    await fx.capture(frame0(), "walk", "--append", "--anonymize");
    await fx.capture(hurt(), "walk", "--append", "--anonymize");
    const sequence = await loadSequence(seqPath("walk"));
    expect(sequence.anonymized).toBe(true);
    const decoded = await decodeSequence(sequence);
    const otName = (i: number) => {
      const party = decoded[i]?.resources.party as
        | { pokemon: { ot: { name: string } }[] }
        | undefined;
      return party?.pokemon.at(0)?.ot.name;
    };
    expect(otName(0)).toBe(otName(1));
    expect(otName(0)).not.toBe("BRENDAN");
  });

  test("--anonymize reuses frame 0's key, so an unchanged ID is not patched", async () => {
    await fx.capture(frame0(), "plain", "--append");
    await fx.capture(hurt(), "plain", "--append");
    await fx.capture(frame0(), "masked", "--append", "--anonymize");
    await fx.capture(hurt(), "masked", "--append", "--anonymize");
    const patchedBytes = async (slug: string) => {
      const sequence = await loadSequence(seqPath(slug));
      return (sequence.frames[1]?.patches ?? []).reduce(
        (sum, patch) => sum + patch.length,
        0,
      );
    };
    expect(await patchedBytes("masked")).toBe(await patchedBytes("plain"));
  });

  test("--anonymize draws a fresh key per sequence, not one the slug fixes", async () => {
    const other = dumpCapture();
    try {
      await fx.capture(frame0(), "walk", "--append", "--anonymize");
      await other.capture(frame0(), "walk", "--append", "--anonymize");
      const first = frameStates(await loadSequence(seqPath("walk")))[0];
      const second = frameStates(
        await loadSequence(other.path("walk.sequence.json")),
      )[0];
      const bytes = (state: FrameState | undefined) =>
        Buffer.concat((state ?? []).map((r) => Buffer.from(r.bytes)));
      // The same slug and the same game memory: a slug-derived key would give identical files.
      // Two random keys collide once in 65535 runs.
      expect(bytes(first).equals(bytes(second))).toBe(false);
    } finally {
      other.cleanup();
    }
  });

  describe("refuses and leaves every file untouched", () => {
    test("when the profile's regions differ from frame 0's", async () => {
      await threeFrames();
      const real = await loadSequence(seqPath("walk"));
      const [first] = frameStates(real);
      const trimmed = startSequence(
        real,
        "intro",
        (first as FrameState).slice(1),
      );
      writeFileSync(seqPath("walk"), serializeSequence(trimmed));
      const before = snapshot();
      fx.lines.length = 0;
      expect(await fx.capture(hurt(), "walk", "--append")).toBe(1);
      expect(fx.lines.join("\n")).toContain("declared regions differ");
      expect(snapshot()).toEqual(before);
    });

    test("when --anonymize disagrees with the file", async () => {
      await threeFrames();
      const before = snapshot();
      expect(await fx.capture(hurt(), "walk", "--append", "--anonymize")).toBe(
        1,
      );
      expect(fx.lines.join("\n")).toContain(
        "Every frame of a sequence is treated alike",
      );
      expect(snapshot()).toEqual(before);
    });

    test("when the new size would pass 1 MB, and says the size, the cap and a new slug", async () => {
      await fx.capture(frame0(), "walk", "--append");
      const sequence = await loadSequence(seqPath("walk"));
      const room = SEQUENCE_MAX_BYTES - sequenceBytes(sequence) - 10;
      const padded = { ...sequence, description: "x".repeat(room) };
      padded.frames = sequence.frames;
      writeFileSync(seqPath("walk"), serializeSequence(padded));
      const before = snapshot();
      fx.lines.length = 0;
      expect(await fx.capture(hurt(), "walk", "--append")).toBe(1);
      expect(fx.lines.join("\n")).toMatch(/over the 1024\.0 KB cap.*new slug/);
      expect(snapshot()).toEqual(before);
    });

    test("when an approved sequence golden exists", async () => {
      await threeFrames();
      writeFileSync(fx.path("walk.sequence.expected.json"), "{}\n");
      const before = snapshot();
      expect(await fx.capture(hurt(), "walk", "--append")).toBe(1);
      expect(fx.lines.join("\n")).toContain("is approved");
      expect(snapshot()).toEqual(before);
    });
  });

  test("writes beside a plain fixture of the same slug without touching it", async () => {
    expect(await fx.capture(frame0(), "walk")).toBe(0);
    expect(await fx.capture(frame0(), "walk", "--append")).toBe(0);
    expect(readdirSync(join(fx.out, PROFILE)).sort()).toEqual([
      "walk.expected.draft.json",
      "walk.fixture.json",
      "walk.sequence.expected.draft.json",
      "walk.sequence.json",
    ]);
  });
});

describe("assertSequenceGolden", () => {
  const golden = (frames: Record<string, unknown>[]) => ({
    frames: frames.map((resources) => ({ resources })),
    verified: [],
  });

  test("passes when every frame matches", () => {
    expect(() =>
      assertSequenceGolden(golden([{ a: 1 }, { a: 2 }]), [{ a: 1 }, { a: 2 }]),
    ).not.toThrow();
  });

  test("reports a difference with its frame path", () => {
    expect(() =>
      assertSequenceGolden(golden([{ a: 1 }, { a: 2 }]), [{ a: 1 }, { a: 3 }]),
    ).toThrow(/frames\[1\]/);
  });

  test("fails when the frame count differs", () => {
    expect(() =>
      assertSequenceGolden(golden([{ a: 1 }, { a: 2 }]), [{ a: 1 }]),
    ).toThrow();
    expect(() =>
      assertSequenceGolden(golden([{ a: 1 }]), [{ a: 1 }, { a: 2 }]),
    ).toThrow();
  });
});
