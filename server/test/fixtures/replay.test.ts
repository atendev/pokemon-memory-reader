import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { decodeFixture } from "../../src/fixture/decode";
import { loadFixture } from "../../src/fixture/file";
import { assertGolden, loadGolden } from "../../src/fixture/golden";

const goldens = [
  ...new Bun.Glob("*/*.expected.json").scanSync(import.meta.dir),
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
