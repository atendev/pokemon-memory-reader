import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FIXTURE_MAX_BYTES, SEQUENCE_MAX_BYTES } from "../../src/fixture/file";
import { limitProblems, sizeProblem } from "../support/fixture-limits";

describe("sizeProblem", () => {
  test("a fixture over 256 KB names the file, both sizes and what to do", () => {
    expect(
      sizeProblem("fixtures/a/big.fixture.json", FIXTURE_MAX_BYTES + 1),
    ).toBe(
      "fixtures/a/big.fixture.json is 257 KB, over the 256 KB cap for a fixture file (spec §12.1). Capture fewer regions, or split the state into two fixtures. No Git LFS.",
    );
  });

  test("a file at its cap passes", () => {
    expect(sizeProblem("a.fixture.json", FIXTURE_MAX_BYTES)).toBeNull();
    expect(sizeProblem("a.sequence.json", SEQUENCE_MAX_BYTES)).toBeNull();
  });

  test("a sequence file has the 1 MB cap, and a golden or draft the same backstop", () => {
    expect(sizeProblem("a.sequence.json", FIXTURE_MAX_BYTES + 1)).toBeNull();
    expect(sizeProblem("a.sequence.json", SEQUENCE_MAX_BYTES + 1)).toContain(
      "over the 1024 KB cap for a sequence file",
    );
    expect(sizeProblem("a.expected.json", SEQUENCE_MAX_BYTES + 1)).toContain(
      "for a golden",
    );
    expect(
      sizeProblem("a.expected.draft.json", SEQUENCE_MAX_BYTES + 1),
    ).toContain("for a draft golden");
  });

  test("a name of no known kind has no cap here", () => {
    expect(sizeProblem("README.md", SEQUENCE_MAX_BYTES * 9)).toBeNull();
  });
});

describe("limitProblems", () => {
  const dirs: string[] = [];
  afterEach(async () => {
    for (const dir of dirs.splice(0)) await rm(dir, { recursive: true });
  });

  async function tree(files: Record<string, number>): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), "pmr-limits-"));
    dirs.push(root);
    for (const [name, size] of Object.entries(files)) {
      await mkdir(join(root, "fixtures", name.split("/")[0] ?? ""), {
        recursive: true,
      });
      await writeFile(join(root, "fixtures", name), "x".repeat(size));
    }
    return root;
  }

  test("reports an oversized fixture by its path under the base", async () => {
    const base = await tree({
      "emerald-us-1.0/big.fixture.json": FIXTURE_MAX_BYTES + 1,
      "emerald-us-1.0/ok.fixture.json": 10,
    });
    expect(limitProblems(join(base, "fixtures"), base)).toEqual([
      expect.stringMatching(
        /^fixtures\/emerald-us-1\.0\/big\.fixture\.json is 257 KB/,
      ),
    ]);
  });

  test("strict mode fails a savestate or dump in a profile folder, and allows notes", async () => {
    const base = await tree({
      "emerald-us-1.0/start.ss1": 5,
      "emerald-us-1.0/ewram.bin": 5,
      "emerald-us-1.0/NOTES.md": 5,
    });
    const root = join(base, "fixtures");
    expect(limitProblems(root, base)).toEqual([]);
    expect(limitProblems(root, base, true)).toEqual([
      expect.stringContaining("fixtures/emerald-us-1.0/ewram.bin is not"),
      expect.stringContaining("fixtures/emerald-us-1.0/start.ss1 is not"),
    ]);
  });

  test("strict mode leaves code and notes beside the profile folders alone, and a missing root is empty", async () => {
    const base = await tree({ "emerald-us-1.0/a.fixture.json": 1 });
    await writeFile(join(base, "fixtures", "coverage.ts"), "x");
    await writeFile(join(base, "fixtures", "README.md"), "x");
    expect(limitProblems(join(base, "fixtures"), base, true)).toEqual([]);
    expect(limitProblems(join(base, "nope"), base, true)).toEqual([]);
  });

  test("strict mode fails a savestate or dump at the fixtures root", async () => {
    const base = await tree({ "emerald-us-1.0/a.fixture.json": 1 });
    await writeFile(join(base, "fixtures", "start.ss1"), "x");
    expect(limitProblems(join(base, "fixtures"), base, true)).toEqual([
      expect.stringContaining("fixtures/start.ss1 is not"),
    ]);
  });
});
