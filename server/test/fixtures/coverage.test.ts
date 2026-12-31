import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type CoverageInputs,
  checkCoverage,
  type FixtureIndex,
  type FoundState,
  renderCoverage,
  scanFixtures,
} from "../support/coverage-guard";
import {
  COVERAGE_DOC,
  FIXTURES_ROOT,
  repoCoverage,
} from "../support/coverage-report";
import { limitProblems } from "../support/fixture-limits";
import { ALL_SUPPORTED, NONE_SUPPORTED } from "../support/supported";
import {
  PRIMARY_REVISIONS,
  REQUIRED_STATES,
  type RequiredState,
  requiredFor,
} from "./coverage";

const NONE: Record<"gen1" | "gen2" | "gen3" | "cfru", readonly string[]> = {
  gen1: [],
  gen2: [],
  gen3: ["emerald-us-1.0"],
  cfru: [],
};

/** A two-state matrix so each case reads on its own. */
const STATES: readonly RequiredState[] = [
  { slug: "party", tier: 1, state: "A party", verifies: ["party.pokemon"] },
  { slug: "egg", tier: 2, state: "An egg", verifies: [] },
];
const required = (_format: string, tier?: 1 | 2) =>
  STATES.filter((s) => tier === undefined || s.tier === tier);

const found = (over: Partial<FoundState> = {}): FoundState => ({
  fixture: true,
  golden: true,
  draft: false,
  verified: ["party.pokemon"],
  goldenProblem: null,
  verifiedProblems: [],
  resources: [],
  ...over,
});

const index = (folders: Record<string, Record<string, FoundState>>) =>
  new Map(
    Object.entries(folders).map(([id, states]) => [
      id,
      new Map(Object.entries(states)),
    ]),
  ) as FixtureIndex;

const inputs = (over: Partial<CoverageInputs>): CoverageInputs => ({
  index: index({}),
  profiles: [{ id: "emerald-us-1.0", dataFormat: "gen3", fixture: "none" }],
  support: NONE_SUPPORTED,
  primary: NONE,
  required,
  ...over,
});

describe("the coverage guard", () => {
  test("a supported format fails when a primary revision lacks a tier 1 state", () => {
    const { failures } = checkCoverage(inputs({ support: ALL_SUPPORTED }));
    expect(failures).toEqual([
      "emerald-us-1.0/party: gen3 is supported, so every primary revision needs this tier 1 fixture",
    ]);
  });

  test("an unsupported format with no fixtures passes and lists its gaps", () => {
    const report = checkCoverage(inputs({}));
    expect(report.failures).toEqual([]);
    expect(report.tier2Gaps).toEqual(["emerald-us-1.0/egg"]);
    expect(report.noFixture).toEqual(["emerald-us-1.0"]);
  });

  test("a supported format with every tier 1 state verified passes, and tier 2 gaps never fail", () => {
    const report = checkCoverage(
      inputs({
        support: ALL_SUPPORTED,
        profiles: [
          { id: "emerald-us-1.0", dataFormat: "gen3", fixture: "full" },
        ],
        index: index({ "emerald-us-1.0": { party: found() } }),
      }),
    );
    expect(report.failures).toEqual([]);
    expect(report.tier2Gaps).toEqual(["emerald-us-1.0/egg"]);
  });

  test("a tier 1 golden that doesn't verify a named field fails", () => {
    const { failures } = checkCoverage(
      inputs({
        profiles: [],
        index: index({
          "emerald-us-1.0": { party: found({ verified: [] }) },
        }),
      }),
    );
    expect(failures).toEqual([
      "emerald-us-1.0/party: the golden's verified list lacks party.pokemon",
    ]);
  });

  test("a fixture with no golden, a draft golden and an orphan golden fail", () => {
    const { failures } = checkCoverage(
      inputs({
        profiles: [],
        index: index({
          "emerald-us-1.0": {
            party: found({ golden: false, verified: null }),
            egg: found({ draft: true }),
            other: found({ fixture: false }),
          },
        }),
      }),
    );
    expect(failures).toEqual([
      "emerald-us-1.0/egg: a draft golden is committed, and only the owner promotes it",
      "emerald-us-1.0/other: the golden has no fixture",
      "emerald-us-1.0/party: the fixture has no golden",
    ]);
  });

  test("a folder that matches no profile, and an unreadable golden, fail", () => {
    const { failures } = checkCoverage(
      inputs({
        profiles: [],
        index: index({
          "nope-us-1.0": { party: found() },
          "emerald-us-1.0": {
            party: found({ verified: null, goldenProblem: "bad" }),
          },
        }),
      }),
    );
    expect(failures).toContain(
      "nope-us-1.0: no profile or primary revision has this id",
    );
    expect(failures).toContain(
      "emerald-us-1.0/party: the golden is unreadable (bad)",
    );
  });

  test("the verified list's own problems fail, each under its fixture", () => {
    const { failures } = checkCoverage(
      inputs({
        profiles: [],
        index: index({
          "emerald-us-1.0": {
            party: found({ verifiedProblems: ["the verified list is odd"] }),
          },
        }),
      }),
    );
    expect(failures).toEqual([
      "emerald-us-1.0/party: the verified list is odd",
    ]);
  });

  test("a profile's fixture level is checked against its folder", () => {
    const profiles = (fixture: "full" | "smoke" | "none") => [
      { id: "emerald-us-1.0", dataFormat: "gen3", fixture } as const,
    ];
    const withParty = index({ "emerald-us-1.0": { party: found() } });
    expect(
      checkCoverage(inputs({ profiles: profiles("none"), index: withParty }))
        .failures,
    ).toEqual([
      'emerald-us-1.0: the profile says fixture "none" but has a fixture folder',
    ]);
    expect(
      checkCoverage(inputs({ profiles: profiles("smoke"), index: withParty }))
        .failures,
    ).toEqual([
      'emerald-us-1.0/smoke-party: the profile says fixture "smoke" but lacks this smoke fixture',
      'emerald-us-1.0/smoke-player: the profile says fixture "smoke" but lacks this smoke fixture',
    ]);
    expect(
      checkCoverage(inputs({ profiles: profiles("full") })).failures,
    ).toEqual([
      'emerald-us-1.0/party: the profile says fixture "full" but lacks this tier 1 fixture',
    ]);
  });

  test("the lists come back sorted and without repeats", () => {
    const report = checkCoverage(
      inputs({
        primary: { ...NONE, gen3: ["ruby-us-1.0", "emerald-us-1.0"] },
        profiles: [],
      }),
    );
    expect(report.tier2Gaps).toEqual(["emerald-us-1.0/egg", "ruby-us-1.0/egg"]);
    expect(report.noFixture).toEqual(["emerald-us-1.0", "ruby-us-1.0"]);
  });
});

describe("scanFixtures", () => {
  const dirs: string[] = [];
  afterEach(async () => {
    for (const dir of dirs.splice(0)) await rm(dir, { recursive: true });
  });

  test("reads fixtures, goldens and drafts by profile and slug", async () => {
    const root = await mkdtemp(join(tmpdir(), "pmr-coverage-"));
    dirs.push(root);
    await mkdir(join(root, "emerald-us-1.0"));
    const at = (name: string) => join(root, "emerald-us-1.0", name);
    await writeFile(at("party.fixture.json"), "{}");
    await writeFile(
      at("party.expected.json"),
      '{"verified":["a"],"resources":{}}',
    );
    await writeFile(at("egg.fixture.json"), "{}");
    await writeFile(at("egg.expected.draft.json"), "{}");
    await writeFile(at("bad.expected.json"), '{"verified":3}');
    await writeFile(join(root, "coverage.ts"), "");
    const scanned = await scanFixtures(root);
    const folder = scanned.get("emerald-us-1.0");
    expect(folder?.get("party")).toMatchObject({
      fixture: true,
      golden: true,
      verified: ["a"],
    });
    expect(folder?.get("egg")).toMatchObject({
      fixture: true,
      golden: false,
      draft: true,
    });
    expect(folder?.get("bad")?.goldenProblem).toContain("verified");
    expect(folder?.get("party")?.verifiedProblems).toEqual([
      "the verified list names a, which isn't in the golden's resources",
    ]);
    expect([...scanned.keys()]).toEqual(["emerald-us-1.0"]);
  });

  test("a missing folder is empty", async () => {
    expect((await scanFixtures("/nonexistent-pmr-fixtures")).size).toBe(0);
  });
});

describe("the committed matrix", () => {
  test("slugs are unique kebab-case and tier 1 covers every format", () => {
    const slugs = REQUIRED_STATES.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const format of Object.keys(
      PRIMARY_REVISIONS,
    ) as (keyof typeof PRIMARY_REVISIONS)[])
      expect(requiredFor(format, 1).map((s) => s.slug)).toContain(
        "boxes-filled",
      );
  });

  test("every verification fixture names the fact it proves", () => {
    for (const state of REQUIRED_STATES.filter((s) =>
      s.slug.startsWith("proves-"),
    ))
      expect(state.proves).toBeTruthy();
  });
});

describe("the repo's fixtures", () => {
  test("the guard finds no failure, which is also the support gate for every format flagged supported", async () => {
    const { report } = await repoCoverage();
    expect(report.failures).toEqual([]);
  });

  test("every file under fixtures/ is a known kind and within its cap", () => {
    const testDir = join(FIXTURES_ROOT, "..");
    expect([
      ...limitProblems(FIXTURES_ROOT, testDir, true),
      ...limitProblems(join(testDir, "fixture", "synthetic"), testDir),
    ]).toEqual([]);
  });

  test("docs/coverage.md is generated from the matrix and isn't stale", async () => {
    const { doc } = await repoCoverage();
    const committed = await Bun.file(COVERAGE_DOC).text();
    expect(
      committed,
      "docs/coverage.md is stale: run `bun run coverage` and commit it",
    ).toBe(doc);
  });

  test("the generated page changes when a flag, a fixture or the matrix does", async () => {
    const base = await repoCoverageDocWith({});
    expect(
      await repoCoverageDocWith({
        support: { ...ALL_SUPPORTED, gen1: false },
      }),
    ).not.toBe(base);
    expect(
      await repoCoverageDocWith({
        states: [
          ...REQUIRED_STATES,
          { slug: "extra", tier: 2, state: "x", verifies: [] },
        ],
      }),
    ).not.toBe(base);
  });
});

async function repoCoverageDocWith(
  over: Partial<CoverageInputs> & { states?: readonly RequiredState[] },
): Promise<string> {
  const { repoCoverageInputs } = await import("../support/coverage-report");
  const real = await repoCoverageInputs();
  return renderCoverage({ ...real, states: REQUIRED_STATES, ...over });
}

describe("tier 1 state content", () => {
  const mon = (over: object = {}) => ({
    nickname: "ABC",
    status: "none",
    ...over,
  });
  const battle = (over: object = {}) => ({
    active: true,
    kind: "trainer",
    format: "single",
    turn: 1,
    opponent: { party: [{ revealed: true }, { revealed: false }] },
    ...over,
  });
  const full = [mon({ status: "poison" }), ...Array(5).fill(mon())];
  const filled = { slots: [null, mon()] };
  const bare = { slots: [null] };
  const pocket = (count: number) => ({ items: Array(count).fill({}) });

  const cases: readonly [string, object, readonly object[]][] = [
    [
      "new-game-empty-party",
      { party: { pokemon: [] } },
      [{ party: { pokemon: [mon()] } }, {}],
    ],
    [
      "full-party-status",
      { party: { pokemon: full } },
      [
        { party: { pokemon: full.slice(0, 5) } },
        { party: { pokemon: Array(6).fill(mon()) } },
      ],
    ],
    [
      "nickname-special-characters",
      { party: { pokemon: [mon({ nickname: "A♂!" })] } },
      [{ party: { pokemon: [mon(), mon({ nickname: "A♂!" })] } }],
    ],
    [
      "bag-all-pockets",
      { bag: { pockets: [pocket(1), pocket(2)] } },
      [{ bag: { pockets: [pocket(1), pocket(0)] } }, { bag: { pockets: [] } }],
    ],
    [
      "boxes-filled",
      { boxes: { boxes: [filled, bare, filled] } },
      [{ boxes: { boxes: [filled, bare] } }],
    ],
    [
      "wild-battle-turn-1",
      { battle: battle({ kind: "wild" }) },
      [
        { battle: battle() },
        { battle: battle({ kind: "wild", turn: 2 }) },
        { battle: battle({ kind: "wild", turn: null }) },
        { battle: battle({ kind: "wild", format: "double" }) },
        { battle: { active: false } },
      ],
    ],
    [
      "trainer-battle-turn-1",
      { battle: battle() },
      [
        { battle: battle({ kind: "wild" }) },
        { battle: battle({ turn: 2 }) },
        { battle: battle({ format: "double" }) },
        { battle: battle({ opponent: { party: [{ revealed: true }] } }) },
        {
          battle: battle({
            opponent: { party: [{ revealed: true }, { revealed: true }] },
          }),
        },
        {
          battle: battle({
            opponent: { party: [{ revealed: false }, null] },
          }),
        },
      ],
    ],
  ];

  const guard = (
    slug: string,
    resources: readonly object[],
    id = "emerald-us-1.0",
  ) => {
    const state = requiredFor("gen3", 1).find((s) => s.slug === slug);
    const verified = state?.verifies ?? [];
    return checkCoverage(
      inputs({
        profiles: [],
        required: requiredFor,
        primary: { ...NONE, gen1: ["red-us-1.0"] },
        index: index({ [id]: { [slug]: found({ verified, resources }) } }),
      }),
    ).failures;
  };

  for (const [slug, shown, others] of cases)
    test(`${slug} passes only when the golden shows it`, () => {
      expect(guard(slug, [shown])).toEqual([]);
      for (const other of others)
        expect(guard(slug, [other]), JSON.stringify(other)).toEqual([
          expect.stringContaining(
            `emerald-us-1.0/${slug}: the golden doesn't show its state`,
          ),
        ]);
    });

  test("one frame of a sequence is enough", () => {
    expect(
      guard("new-game-empty-party", [
        { party: { pokemon: [mon()] } },
        { party: { pokemon: [] } },
      ]),
    ).toEqual([]);
  });

  test("a turn counter that can't be read yet passes outside Gen 3", () => {
    const unread = { battle: battle({ turn: null }) };
    expect(guard("trainer-battle-turn-1", [unread], "red-us-1.0")).toEqual([]);
  });

  test("an unknown status is no status condition", () => {
    const party = [mon({ status: null }), ...Array(5).fill(mon())];
    expect(guard("full-party-status", [{ party: { pokemon: party } }])).toEqual(
      [expect.stringContaining("the golden doesn't show its state")],
    );
  });

  test("Gen 1-2 need the current box among the filled ones", () => {
    const boxes = (currentBox: number | null) => ({
      boxes: { currentBox, boxes: [bare, filled, filled] },
    });
    const run = (currentBox: number | null) =>
      guard("boxes-filled", [boxes(currentBox)], "red-us-1.0");
    expect(run(1)).toEqual([]);
    expect(run(0)).toHaveLength(1);
    expect(run(null)).toHaveLength(1);
  });

  test("a golden without a resources object is unreadable", async () => {
    const root = await mkdtemp(join(tmpdir(), "coverage-"));
    try {
      const dir = join(root, "emerald-us-1.0");
      await mkdir(dir);
      await writeFile(
        join(dir, "a.sequence.expected.json"),
        JSON.stringify({ verified: [], frames: [{ resources: null }] }),
      );
      await writeFile(
        join(dir, "b.expected.json"),
        JSON.stringify({ verified: [] }),
      );
      const states = (await scanFixtures(root)).get("emerald-us-1.0");
      for (const slug of ["a", "b"]) {
        expect(states?.get(slug)?.goldenProblem, slug).toContain("resources");
        expect(states?.get(slug)?.resources, slug).toEqual([]);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("the scan keeps every frame's resources", async () => {
    const root = await mkdtemp(join(tmpdir(), "coverage-"));
    try {
      const dir = join(root, "emerald-us-1.0");
      await mkdir(dir);
      await writeFile(
        join(dir, "a.sequence.expected.json"),
        JSON.stringify({
          verified: [],
          frames: [{ resources: { n: 1 } }, { resources: { n: 2 } }],
        }),
      );
      await writeFile(
        join(dir, "b.expected.json"),
        JSON.stringify({ verified: [], resources: { n: 3 } }),
      );
      const states = (await scanFixtures(root)).get("emerald-us-1.0");
      expect(JSON.stringify(states?.get("a")?.resources)).toBe(
        '[{"n":1},{"n":2}]',
      );
      expect(JSON.stringify(states?.get("b")?.resources)).toBe('[{"n":3}]');
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
