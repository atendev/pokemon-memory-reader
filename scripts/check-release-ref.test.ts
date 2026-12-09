import { afterAll, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildBody,
  CHANGELOG_FILE,
  changelogSection,
  checkRef,
  lintBodyLinks,
  PRERELEASE_BRANCH,
  parseTag,
  type RefFacts,
} from "./check-release-ref";

const BRANCH = "wayfinder/v2-build-master";
function facts(over: Partial<RefFacts>): RefFacts {
  return {
    tag: "v2.0.0-beta.1",
    kind: "app",
    packageVersion: "2.0.0-beta.1",
    onMain: false,
    branchExists: true,
    onBranch: true,
    prereleaseBranch: BRANCH,
    ...over,
  };
}

describe("parseTag", () => {
  test("reads app and api tags and tells prereleases from stable ones", () => {
    expect(parseTag("v2.0.0", "app")).toEqual({
      version: "2.0.0",
      prerelease: false,
    });
    expect(parseTag("v2.0.0-rc.1", "app")).toEqual({
      version: "2.0.0-rc.1",
      prerelease: true,
    });
    expect(parseTag("api-v2.0.0-beta.2", "api")).toEqual({
      version: "2.0.0-beta.2",
      prerelease: true,
    });
  });
  test("refuses tags that are not semver or have the wrong prefix", () => {
    for (const tag of [
      "v1-lua",
      "v2.0",
      "v2.0.0+build",
      "v02.0.0",
      "v2.0.0-",
      "api-v2.0.0",
    ]) {
      expect(typeof parseTag(tag, "app")).toBe("string");
    }
    expect(typeof parseTag("v2.0.0", "api")).toBe("string");
  });
});

describe("checkRef rule table", () => {
  test("a stable tag passes only from main with the constant gone", () => {
    const stable = {
      tag: "v2.0.0",
      packageVersion: "2.0.0",
      prereleaseBranch: null,
    };
    expect(checkRef(facts({ ...stable, onMain: true }))).toEqual([]);
    expect(
      checkRef(facts({ ...stable, onMain: false, onBranch: true })),
    ).toHaveLength(1);
  });
  test("a stable tag fails while PRERELEASE_BRANCH is set, and says which constant", () => {
    const problems = checkRef(
      facts({ tag: "v2.0.0", packageVersion: "2.0.0", onMain: true }),
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("PRERELEASE_BRANCH");
  });
  test("a stable tag from the prerelease branch only is refused", () => {
    expect(
      checkRef(
        facts({
          tag: "v2.0.0",
          packageVersion: "2.0.0",
          onMain: false,
          onBranch: true,
        }),
      ).length,
    ).toBeGreaterThan(0);
  });
  test("a prerelease passes from main, from the branch, and fails from neither", () => {
    expect(checkRef(facts({ onMain: true, onBranch: false }))).toEqual([]);
    expect(checkRef(facts({ onMain: false, onBranch: true }))).toEqual([]);
    expect(checkRef(facts({ onMain: false, onBranch: false }))).toHaveLength(1);
  });
  test("a prerelease needs main when the constant is empty", () => {
    expect(checkRef(facts({ prereleaseBranch: null, onMain: true }))).toEqual(
      [],
    );
    expect(
      checkRef(
        facts({ prereleaseBranch: null, onMain: false, onBranch: true }),
      ),
    ).toHaveLength(1);
  });
  test("a branch missing on origin fails even when the commit is on main", () => {
    const problems = checkRef(
      facts({ onMain: true, branchExists: false, onBranch: false }),
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("doesn't exist on origin");
  });
  test("a version that differs from package.json fails, for app and api", () => {
    expect(
      checkRef(facts({ onMain: true, packageVersion: "2.0.0-beta.2" }))[0],
    ).toContain("server/package.json");
    const api = facts({
      tag: "api-v2.0.0-beta.1",
      kind: "api",
      onMain: true,
      packageVersion: "1.0.0",
    });
    expect(checkRef(api)[0]).toContain("api/package.json");
  });
  test("the constant is the integration branch today", () => {
    expect(PRERELEASE_BRANCH).toBe(BRANCH);
  });
});

describe("release body", () => {
  const repo = "atendev/pokemon-memory-reader";
  test("links pinned to the tag pass, others fail", () => {
    const ok = `[a](https://github.com/${repo}/blob/v2.0.0-beta.1/docs/x.md) [b](https://github.com/${repo}/tree/v2.0.0-beta.1/docs)`;
    expect(lintBodyLinks(ok, repo, "v2.0.0-beta.1")).toEqual([]);
    for (const ref of ["main", "wayfinder/v2-build-master", "v2.0.0-alpha.1"]) {
      expect(
        lintBodyLinks(
          `https://github.com/${repo}/blob/${ref}/README.md`,
          repo,
          "v2.0.0-beta.1",
        ),
      ).toHaveLength(1);
    }
    expect(
      lintBodyLinks(
        "https://github.com/other/repo/blob/main/x",
        repo,
        "v2.0.0-beta.1",
      ),
    ).toEqual([]);
  });
  test("changelogSection finds a bracketed or plain heading and stops at the next", () => {
    const log =
      "# Changelog\n\n## [2.0.0-beta.1] - 2026-12-01\n\nNew things.\n\n## 2.0.0-alpha.0\n\nOld.\n";
    expect(changelogSection(log, "2.0.0-beta.1")).toBe("New things.");
    expect(changelogSection(log, "2.0.0-alpha.0")).toBe("Old.");
    expect(changelogSection(log, "2.0.0")).toBeNull();
  });
  const base = {
    tag: "v2.0.0-beta.1",
    kind: "app" as const,
    repo,
    notes: "### Running this build\n\n- note",
    dryRun: false,
  };
  test("a real release needs the changelog section, a dry run gets a placeholder", () => {
    expect(() => buildBody({ ...base, changelog: null })).toThrow(
      "has no section for 2.0.0-beta.1",
    );
    expect(buildBody({ ...base, changelog: null, dryRun: true })).toContain(
      "Dry run build of v2.0.0-beta.1",
    );
    const body = buildBody({
      ...base,
      changelog: "## 2.0.0-beta.1\n\nFirst beta.",
    });
    expect(body).toBe("First beta.\n\n### Running this build\n\n- note\n");
  });
  test("a real release fails on a To do line left in its section, for the app and the API", () => {
    const stubs = [
      "- To do.",
      "To do.",
      "  * to do",
      "+ To do.  ",
      "1. To do.",
    ];
    for (const [kind, tag, file] of [
      ["app", "v2.0.0-beta.1", "CHANGELOG.md"],
      ["api", "api-v2.0.0-beta.1", "api/CHANGELOG.md"],
    ] as const) {
      for (const line of stubs) {
        const changelog = `## 2.0.0-beta.1\r\n\r\n### Fixes\r\n\r\n${line}\r\n`;
        const input = { ...base, kind, tag, changelog };
        expect(() => buildBody(input), line).toThrow(
          `${file} still has a "To do." line in the section for 2.0.0-beta.1`,
        );
        expect(buildBody({ ...input, dryRun: true })).toContain("### Fixes");
      }
    }
  });
  test("a real release fails on a Not released yet line left in its section, for the app and the API", () => {
    const stubs = [
      "Not released yet.",
      "Not released yet. Fill this section in before the tag.",
      "- not released yet",
      "  Not released yet.  ",
    ];
    for (const [kind, tag, file] of [
      ["app", "v2.0.0-beta.1", "CHANGELOG.md"],
      ["api", "api-v2.0.0-beta.1", "api/CHANGELOG.md"],
    ] as const) {
      for (const line of stubs) {
        const changelog = `## 2.0.0-beta.1\r\n\r\n${line}\r\n\r\n### Fixes\r\n\r\n- A fix.\r\n`;
        const input = { ...base, kind, tag, changelog };
        expect(() => buildBody(input), line).toThrow(
          `${file} still has a "Not released yet." line in the section for 2.0.0-beta.1`,
        );
        expect(buildBody({ ...input, dryRun: true })).toContain("- A fix.");
      }
    }
  });
  test("both leftovers are named in one error", () => {
    const changelog = "## 2.0.0-beta.1\n\nNot released yet.\n\n- To do.\n";
    expect(() => buildBody({ ...base, changelog })).toThrow(
      'still has a "To do." line and a "Not released yet." line in the section',
    );
  });
  test("prose about unreleased things, and a stub in another section, pass", () => {
    const changelog =
      "## 2.0.0-beta.1\n\n- Boxes are not released yet.\n- Not released yet in 1.x: boxes.\n\n## 2.0.0-alpha.0\n\nNot released yet.\n";
    expect(buildBody({ ...base, changelog })).toContain("Not released yet in");
  });
  test("prose about things to do, and a stub in another section, pass", () => {
    const changelog =
      "## 2.0.0-beta.1\n\n- Nothing left to do.\n- To do lists now save.\n\n## 2.0.0-alpha.0\n\n- To do.\n";
    expect(buildBody({ ...base, changelog })).toContain(
      "To do lists now save.",
    );
  });
  test("a bad link in the section fails the body", () => {
    const changelog = `## 2.0.0-beta.1\n\nSee https://github.com/${repo}/blob/main/README.md`;
    expect(() => buildBody({ ...base, changelog })).toThrow(
      "isn't pinned to the tag",
    );
  });
});

describe("the committed changelog and notes", () => {
  const root = join(import.meta.dir, "..");
  const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");

  test("CHANGELOG.md has a section for the beta that a dry run puts in the body", () => {
    expect(changelogSection(changelog, "2.0.0-beta.1")).not.toBeNull();
    const body = buildBody({
      tag: "v2.0.0-beta.1",
      kind: "app",
      repo: "atendev/pokemon-memory-reader",
      changelog,
      notes: readFileSync(join(root, "scripts/release-notes.md"), "utf8"),
      dryRun: true,
    });
    expect(body).not.toContain("{{");
  });

  test("every README link in the body points at a real README heading", () => {
    const readme = readFileSync(join(root, "README.md"), "utf8");
    const slug = (heading: string) =>
      heading
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .replace(/\s+/g, "-");
    const anchors = new Set(
      [...readme.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slug(m[1] ?? "")),
    );
    const body = buildBody({
      tag: "v2.0.0-beta.1",
      kind: "app",
      repo: "atendev/pokemon-memory-reader",
      changelog,
      notes: readFileSync(join(root, "scripts/release-notes.md"), "utf8"),
      dryRun: true,
    });
    const links = [
      ...body.matchAll(/https:\/\/github\.com\/[^\s)]*\/README\.md#([\w-]+)/g),
    ].map((m) => m[1] as string);
    expect(links).toContain("windows-smartscreen");
    for (const anchor of links) expect(anchors.has(anchor)).toBe(true);
  });
});

describe("the body command", () => {
  const root = join(import.meta.dir, "..");
  const run = (cwd: string, tag: string, kind: string, ...extra: string[]) =>
    Bun.spawnSync(
      [
        "bun",
        join(root, "scripts/check-release-ref.ts"),
        "body",
        "--tag",
        tag,
        "--kind",
        kind,
        "--repo",
        "a/b",
        "--notes",
        join(root, "scripts/release-notes.md"),
        "--out",
        join(dir, `${tag}${extra.join("")}-body.md`),
        ...extra,
      ],
      { cwd },
    );
  const dir = mkdtempSync(join(tmpdir(), "release-stub-"));
  mkdirSync(join(dir, "api"));
  for (const file of Object.values(CHANGELOG_FILE)) {
    writeFileSync(
      join(dir, file),
      "## 2.0.0-beta.1\n\n- To do.\n\n## 2.0.0-beta.2\n\nNot released yet.\n\n- A fix.\n",
    );
  }
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  test.each([
    ["app", "v2.0.0-beta.2"],
    ["api", "api-v2.0.0-beta.2"],
  ] as const)(
    "a tagged %s release that still says Not released yet fails, a dry run passes",
    (kind, tag) => {
      const real = run(dir, tag, kind);
      expect(real.exitCode).toBe(1);
      expect(real.stderr.toString()).toContain(
        `error: ${CHANGELOG_FILE[kind]} still has a "Not released yet." line`,
      );
      expect(existsSync(join(dir, `${tag}-body.md`))).toBe(false);
      expect(run(dir, tag, kind, "--dry-run").exitCode).toBe(0);
    },
  );

  test.each([
    ["app", "v2.0.0-beta.1"],
    ["api", "api-v2.0.0-beta.1"],
  ] as const)(
    "a tagged %s release with an unfilled stub fails and writes no body",
    (kind, tag) => {
      const real = run(dir, tag, kind);
      expect(real.exitCode).toBe(1);
      expect(real.stderr.toString()).toContain(
        `error: ${CHANGELOG_FILE[kind]} still has a "To do." line`,
      );
      expect(existsSync(join(dir, `${tag}-body.md`))).toBe(false);
    },
  );

  test.each([
    ["app", "v2.0.0-beta.1"],
    ["api", "api-v2.0.0-beta.1"],
  ] as const)("a dry run of the committed %s changelog passes", (kind, tag) => {
    const dry = run(root, tag, kind, "--dry-run");
    expect(dry.stderr.toString()).toBe("");
    expect(dry.exitCode).toBe(0);
  });
});
