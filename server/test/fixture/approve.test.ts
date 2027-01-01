import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runApprove } from "../../src/fixture/approve-cli";
import { decodeFixture } from "../../src/fixture/decode";
import { loadFixture } from "../../src/fixture/file";
import { loadGolden, loadSequenceGolden } from "../../src/fixture/golden";
import {
  type DumpCapture,
  dumpCapture,
  PROFILE,
} from "../support/dump-capture";
import { emeraldMemory, TREECKO } from "../support/emerald-memory";

let fx: DumpCapture;
beforeEach(() => {
  fx = dumpCapture();
});
afterEach(() => fx.cleanup());

let lines: string[] = [];
const approve = (...argv: string[]) => {
  lines = [];
  return runApprove([PROFILE, ...argv], {
    fixturesDir: fx.out,
    print: (line) => lines.push(line),
  });
};
const files = () => readdirSync(join(fx.out, PROFILE)).sort();
const snapshot = () =>
  Object.fromEntries(files().map((n) => [n, readFileSync(fx.path(n), "utf8")]));
const text = () => lines.join("\n");

async function plainDraft(...flags: string[]) {
  expect(await fx.capture(emeraldMemory([TREECKO]), "state", ...flags)).toBe(0);
}
async function sequenceDraft(...flags: string[]) {
  const hurt = emeraldMemory([{ ...TREECKO, hp: 11 }]);
  expect(
    await fx.capture(emeraldMemory([TREECKO]), "walk", "--append", ...flags),
  ).toBe(0);
  expect(await fx.capture(hurt, "walk", "--append", ...flags)).toBe(0);
}

describe("fixture:approve on a plain fixture", () => {
  test("renames the draft, writes the verified list and records no name or date", async () => {
    await plainDraft();
    expect(await approve("state", "--verified", "party.pokemon[0].level")).toBe(
      0,
    );
    expect(files()).toEqual(["state.expected.json", "state.fixture.json"]);
    const golden = await loadGolden(fx.path("state.expected.json"));
    expect(golden.verified).toEqual(["party.pokemon[0].level"]);
    expect(
      Object.keys(
        JSON.parse(readFileSync(fx.path("state.expected.json"), "utf8")),
      ).sort(),
    ).toEqual(["resources", "verified"]);
    // The approved golden is the draft the capture wrote, so it still matches a replay.
    const { resources } = await decodeFixture(
      await loadFixture(fx.path("state.fixture.json")),
    );
    expect(golden.resources).toEqual(JSON.parse(JSON.stringify(resources)));
  });

  test("an empty --verified approves with nothing verified", async () => {
    await plainDraft();
    expect(await approve("state", "--verified", "")).toBe(0);
    expect((await loadGolden(fx.path("state.expected.json"))).verified).toEqual(
      [],
    );
  });

  describe("refuses and writes nothing", () => {
    test("when the approved golden exists", async () => {
      await plainDraft();
      writeFileSync(fx.path("state.expected.json"), "{}\n");
      const before = snapshot();
      expect(await approve("state", "--verified", "party.pokemon")).toBe(1);
      expect(text()).toContain("already exists");
      expect(snapshot()).toEqual(before);
    });

    test("when a path isn't in the golden", async () => {
      await plainDraft();
      const before = snapshot();
      expect(
        await approve("state", "--verified", "party.pokemon[9].level"),
      ).toBe(1);
      expect(text()).toContain("party.pokemon[9].level");
      expect(snapshot()).toEqual(before);
    });

    test("when a path names a ROM-dependent null", async () => {
      await plainDraft();
      const draft = JSON.parse(
        readFileSync(fx.path("state.expected.draft.json"), "utf8"),
      );
      draft.resources.battle = {
        opponent: { trainers: [{ id: 5, name: null }] },
      };
      writeFileSync(
        fx.path("state.expected.draft.json"),
        JSON.stringify(draft),
      );
      const before = snapshot();
      expect(
        await approve(
          "state",
          "--verified",
          "battle.opponent.trainers[0].name",
        ),
      ).toBe(1);
      expect(text()).toContain("trainers[0].name");
      expect(snapshot()).toEqual(before);
    });

    test("when a path names a field the anonymizer rewrote", async () => {
      await plainDraft("--anonymize");
      const before = snapshot();
      expect(
        await approve("state", "--verified", "party.pokemon[0].ot.name"),
      ).toBe(1);
      expect(text()).toContain("anonymizer");
      expect(await approve("state", "--verified", "party.pokemon[0]")).toBe(1);
      expect(snapshot()).toEqual(before);
      // A field the anonymizer left alone still approves.
      expect(
        await approve("state", "--verified", "party.pokemon[0].level"),
      ).toBe(0);
    });

    test("when a path names the last battle's copy of an anonymized OT", async () => {
      await plainDraft("--anonymize");
      const draft = JSON.parse(
        readFileSync(fx.path("state.expected.draft.json"), "utf8"),
      );
      draft.resources.battle = {
        active: false,
        lastBattle: {
          opponentParty: [{ ot: { name: "ANON", id: 10000, secretId: 1 } }],
        },
      };
      writeFileSync(
        fx.path("state.expected.draft.json"),
        JSON.stringify(draft),
      );
      const before = snapshot();
      for (const field of ["name", "id", "secretId"])
        expect(
          await approve(
            "state",
            "--verified",
            `battle.lastBattle.opponentParty[0].ot.${field}`,
          ),
        ).toBe(1);
      expect(text()).toContain("anonymizer");
      expect(snapshot()).toEqual(before);
    });

    test("when there is no draft, or the draft has no fixture beside it", async () => {
      expect(await approve("state", "--verified", "")).toBe(1);
      expect(text()).toContain("No draft");
      await plainDraft();
      writeFileSync(fx.path("lone.expected.draft.json"), "{}");
      expect(await approve("lone", "--verified", "")).toBe(1);
      expect(text()).toContain("lone.fixture.json beside it");
      expect(existsSync(fx.path("lone.expected.json"))).toBe(false);
    });

    test("when a slug has both a plain draft and a sequence draft", async () => {
      await plainDraft();
      writeFileSync(fx.path("state.sequence.expected.draft.json"), "{}");
      expect(await approve("state", "--verified", "")).toBe(1);
      expect(text()).toContain("both a plain draft and a sequence draft");
    });
  });

  test("bad arguments exit 2 and write nothing", async () => {
    await plainDraft();
    const before = snapshot();
    expect(await approve("state")).toBe(2);
    expect(await approve("Bad_Slug", "--verified", "")).toBe(2);
    expect(await approve("--verified", "")).toBe(2);
    expect(snapshot()).toEqual(before);
  });
});

describe("fixture:approve on a sequence", () => {
  test("promotes the sequence draft with frame-indexed paths", async () => {
    await sequenceDraft();
    expect(
      await approve("walk", "--verified", "frames[1].party.pokemon[0].hp"),
    ).toBe(0);
    expect(files()).toEqual([
      "walk.sequence.expected.json",
      "walk.sequence.json",
    ]);
    const golden = await loadSequenceGolden(
      fx.path("walk.sequence.expected.json"),
    );
    expect(golden.verified).toEqual(["frames[1].party.pokemon[0].hp"]);
    expect(golden.frames).toHaveLength(2);
    expect(
      Object.keys(
        JSON.parse(
          readFileSync(fx.path("walk.sequence.expected.json"), "utf8"),
        ),
      ).sort(),
    ).toEqual(["frames", "verified"]);
  });

  describe("refuses and writes nothing", () => {
    test("when a path is not in the golden, or names a frame that isn't there", async () => {
      await sequenceDraft();
      const before = snapshot();
      expect(
        await approve("walk", "--verified", "frames[5].party.pokemon[0].hp"),
      ).toBe(1);
      expect(await approve("walk", "--verified", "party.pokemon[0].hp")).toBe(
        1,
      );
      expect(snapshot()).toEqual(before);
    });

    test("when the approved sequence golden exists", async () => {
      await sequenceDraft();
      writeFileSync(fx.path("walk.sequence.expected.json"), "{}\n");
      const before = snapshot();
      expect(await approve("walk", "--verified", "")).toBe(1);
      expect(snapshot()).toEqual(before);
    });

    test("when a path names a ROM-dependent null on any frame", async () => {
      await sequenceDraft();
      const draft = JSON.parse(
        readFileSync(fx.path("walk.sequence.expected.draft.json"), "utf8"),
      );
      draft.frames[1].resources.battle = {
        opponent: { trainers: [{ id: 5, name: null }] },
      };
      writeFileSync(
        fx.path("walk.sequence.expected.draft.json"),
        JSON.stringify(draft),
      );
      const before = snapshot();
      expect(
        await approve(
          "walk",
          "--verified",
          "frames[1].battle.opponent.trainers[0].name",
        ),
      ).toBe(1);
      expect(snapshot()).toEqual(before);
    });

    test("when a path names a field the anonymizer rewrote", async () => {
      await sequenceDraft("--anonymize");
      const before = snapshot();
      expect(
        await approve(
          "walk",
          "--verified",
          "frames[0].party.pokemon[0].ot.name",
        ),
      ).toBe(1);
      expect(text()).toContain("anonymizer");
      expect(snapshot()).toEqual(before);
    });
  });
});
