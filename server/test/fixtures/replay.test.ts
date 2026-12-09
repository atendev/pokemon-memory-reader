import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { decodeFixture, decodeSequence } from "../../src/fixture/decode";
import { loadFixture } from "../../src/fixture/file";
import {
  assertGolden,
  assertSequenceGolden,
  loadGolden,
  loadSequenceGolden,
} from "../../src/fixture/golden";
import { loadSequence } from "../../src/fixture/sequence";

const goldens = [
  ...new Bun.Glob("*/*.expected.json").scanSync(import.meta.dir),
].filter((name) => !name.endsWith(".sequence.expected.json"));
const sequenceGoldens = [
  ...new Bun.Glob("*/*.sequence.expected.json").scanSync(import.meta.dir),
];

describe("every committed fixture decodes to its golden", () => {
  test.each(goldens)("%s", async (name) => {
    const path = join(import.meta.dir, name);
    const fixture = await loadFixture(
      path.replace(/\.expected\.json$/, ".fixture.json"),
    );
    const { resources } = await decodeFixture(fixture);
    assertGolden(await loadGolden(path), resources, name);
  });

  test("a golden sits in its own profile's folder", async () => {
    for (const name of goldens) {
      const fixture = await loadFixture(
        join(
          import.meta.dir,
          name.replace(/\.expected\.json$/, ".fixture.json"),
        ),
      );
      expect(name.split("/")[0]).toBe(fixture.profileId);
    }
  });
});

describe("every committed sequence replays to its golden, frame by frame", () => {
  test.each(sequenceGoldens)("%s", async (name) => {
    const path = join(import.meta.dir, name);
    const sequence = await loadSequence(
      path.replace(/\.sequence\.expected\.json$/, ".sequence.json"),
    );
    const decoded = await decodeSequence(sequence);
    assertSequenceGolden(
      await loadSequenceGolden(path),
      decoded.map((frame) => frame.resources),
      name,
    );
  });

  test("a sequence golden sits in its own profile's folder", async () => {
    for (const name of sequenceGoldens) {
      const sequence = await loadSequence(
        join(
          import.meta.dir,
          name.replace(/\.sequence\.expected\.json$/, ".sequence.json"),
        ),
      );
      expect(name.split("/")[0]).toBe(sequence.profileId);
    }
  });
});
