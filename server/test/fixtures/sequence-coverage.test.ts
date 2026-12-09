import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SEQUENCE_MAX_BYTES } from "../../src/fixture/file";
import { SUPPORTED } from "../../src/format/support";
import { checkCoverage, scanFixtures } from "../support/coverage-guard";
import { limitProblems } from "../support/fixture-limits";

const ID = "emerald-us-1.0";
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "pmr-seq-guard-"));
  mkdirSync(join(root, ID));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const put = (name: string, text: string) =>
  writeFileSync(join(root, ID, name), text);
const golden = (verified: string[]) =>
  JSON.stringify({
    frames: [
      { resources: { battle: { active: false } } },
      {
        resources: {
          battle: {
            active: true,
            opponent: { trainers: [{ id: 5, name: null }] },
          },
        },
      },
    ],
    verified,
  });

/** What the guard reports for a folder of one sequence, with its golden or draft. */
async function failures(): Promise<readonly string[]> {
  return checkCoverage({
    index: await scanFixtures(root),
    profiles: [],
    support: SUPPORTED,
    primary: { gen1: [], gen2: [], gen3: [ID], cfru: [] },
    required: () => [],
  }).failures;
}

describe("the guard on sequence goldens", () => {
  test("an approved sequence golden with real verified paths passes", async () => {
    put("walk.sequence.json", "{}");
    put("walk.sequence.expected.json", golden(["frames[1].battle.active"]));
    expect(await failures()).toEqual([]);
  });

  test("a committed sequence draft fails", async () => {
    put("walk.sequence.json", "{}");
    put("walk.sequence.expected.draft.json", golden([]));
    expect(await failures()).toContain(
      `${ID}/walk: a draft golden is committed, and only the owner promotes it`,
    );
  });

  test("a verified path on a ROM-dependent null fails", async () => {
    put("walk.sequence.json", "{}");
    put(
      "walk.sequence.expected.json",
      golden(["frames[1].battle.opponent.trainers[0].name"]),
    );
    const found = await failures();
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(`${ID}/walk:`);
    expect(found[0]).toContain("trainers[0].name");
  });

  test("a verified path that isn't in the golden fails", async () => {
    put("walk.sequence.json", "{}");
    put("walk.sequence.expected.json", golden(["frames[7].battle.active"]));
    const found = await failures();
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("frames[7].battle.active");
  });

  test("a golden with no sequence beside it fails", async () => {
    put("walk.sequence.expected.json", golden([]));
    expect(await failures()).toEqual([`${ID}/walk: the golden has no fixture`]);
  });

  test("a plain fixture and a sequence under one slug fail", async () => {
    put("walk.fixture.json", "{}");
    put("walk.expected.json", '{"resources":{},"verified":[]}');
    put("walk.sequence.json", "{}");
    put("walk.sequence.expected.json", golden([]));
    expect(await failures()).toContain(
      `${ID}/walk: a plain fixture and a sequence share this slug, and a slug names one or the other`,
    );
  });

  test("a sequence file over 1 MB fails the size check", () => {
    put("walk.sequence.json", " ".repeat(SEQUENCE_MAX_BYTES + 1));
    const problems = limitProblems(root, root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("over the 1024 KB cap for a sequence file");
  });

  test("a sequence file at the cap passes the size check", () => {
    put("walk.sequence.json", " ".repeat(SEQUENCE_MAX_BYTES));
    expect(limitProblems(root, root)).toEqual([]);
  });
});

describe("a sequence golden's tier 1 verifies", () => {
  test("one frame naming the field is enough", async () => {
    put("walk.sequence.json", "{}");
    put("walk.sequence.expected.json", golden(["frames[1].battle.active"]));
    const report = checkCoverage({
      index: await scanFixtures(root),
      profiles: [],
      support: SUPPORTED,
      primary: { gen1: [], gen2: [], gen3: [ID], cfru: [] },
      required: () => [
        { slug: "walk", tier: 1, state: "A walk", verifies: ["battle.active"] },
      ],
    });
    expect(report.failures).toEqual([]);
  });
});
