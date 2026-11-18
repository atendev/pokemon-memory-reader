import { afterAll, describe, expect, test } from "bun:test";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  appendSums,
  type BuiltFile,
  buildArchive,
  commitUrl,
  fetchLine,
  readPins,
  renderSourceSection,
  type SourcePin,
  withSourceSection,
} from "./lgpl-sources";

const dir = mkdtempSync(join(tmpdir(), "lgpl-sources-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function git(cwd: string, ...args: string[]): string {
  const result = Bun.spawnSync(
    ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", ...args],
    { cwd },
  );
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
  return result.stdout.toString().trim();
}

/** A local upstream: `<base>/<repo>` with one commit holding the given files. Returns the commit. */
function makeUpstream(base: string, repo: string, size = 0): string {
  const path = join(base, repo);
  mkdirSync(path, { recursive: true });
  git(path, "init", "-q");
  writeFileSync(join(path, "README"), `${repo}\n`);
  if (size > 0) {
    // Random bytes don't compress, so the archive stays near this size.
    writeFileSync(
      join(path, "blob.bin"),
      crypto.getRandomValues(new Uint8Array(size)),
    );
  }
  git(path, "add", ".");
  git(path, "commit", "-q", "-m", "init");
  return git(path, "rev-parse", "HEAD");
}

function pin(
  repo: string,
  commit: string,
  overrides: Partial<SourcePin> = {},
): SourcePin {
  const base = repo.split("/").pop()?.toLowerCase() ?? repo;
  return {
    label: base,
    repo,
    commit,
    tag: null,
    asset: `${base}-${commit.slice(0, 12)}-source.tar.gz`,
    compression: "gz",
    ...overrides,
  };
}

describe("readPins", () => {
  test("reads Bun and the LGPL components from the committed manifest", () => {
    const pins = readPins();
    expect(pins.map((p) => p.repo)).toEqual([
      "oven-sh/bun",
      "oven-sh/tinycc",
      "oven-sh/WebKit",
    ]);
    expect(pins.map((p) => p.asset)).toEqual([
      "bun-1.4.2-source.tar.gz",
      "tinycc-05f0fafaa3be-source.tar.gz",
      "webkit-2e2aa2290fac-source.tar.xz",
    ]);
    expect(pins[0]?.tag).toBe("bun-v1.4.2");
    expect(pins[0]?.commit).toBe("744846f844374847c902b5e7fd59b4342a51ef99");
  });

  test("a new LGPL component is picked up from its license, with no code change", () => {
    const path = join(dir, "manifest-new.json");
    writeFileSync(
      path,
      JSON.stringify({
        bunVersion: "9.9.9",
        sourceTag: "bun-v9.9.9",
        sourceCommit: "a".repeat(40),
        components: [
          {
            name: "libfoo",
            spdx: "LGPL-2.1-or-later",
            upstream: { repo: "oven-sh/foo", commit: "b".repeat(40) },
          },
          { name: "mit-thing", spdx: "MIT" },
        ],
      }),
    );
    expect(readPins(path).map((p) => p.asset)).toEqual([
      "bun-9.9.9-source.tar.gz",
      "foo-bbbbbbbbbbbb-source.tar.gz",
    ]);
  });

  test("an LGPL component with no upstream commit fails", () => {
    const path = join(dir, "manifest-bad.json");
    writeFileSync(
      path,
      JSON.stringify({
        bunVersion: "9.9.9",
        sourceTag: "bun-v9.9.9",
        sourceCommit: "a".repeat(40),
        components: [{ name: "libfoo", spdx: "LGPL-2.1-or-later" }],
      }),
    );
    expect(() => readPins(path)).toThrow(
      "LGPL component libfoo needs upstream.repo and a full upstream.commit.",
    );
  });
});

describe("buildArchive", () => {
  test("fetches the pinned commit from upstream and archives its tree", async () => {
    const base = join(dir, "up1");
    const commit = makeUpstream(base, "oven-sh/tinycc");
    const out = join(dir, "out1");
    const files = await buildArchive(pin("oven-sh/tinycc", commit), {
      baseUrl: `file://${base}`,
      outDir: out,
    });
    expect(files.map((f) => f.name)).toEqual([
      `tinycc-${commit.slice(0, 12)}-source.tar.gz`,
    ]);
    expect(files[0]?.sha256).toMatch(/^[0-9a-f]{64}$/);
    const listing = Bun.spawnSync([
      "tar",
      "-tzf",
      join(out, files[0]?.name ?? ""),
    ]).stdout.toString();
    expect(listing).toContain(`tinycc-${commit.slice(0, 12)}/README`);
  });

  test("builds an xz archive when the pin asks for one", async () => {
    const base = join(dir, "up2");
    const commit = makeUpstream(base, "oven-sh/WebKit");
    const out = join(dir, "out2");
    const files = await buildArchive(
      pin("oven-sh/WebKit", commit, {
        asset: `webkit-${commit.slice(0, 12)}-source.tar.xz`,
        compression: "xz",
      }),
      { baseUrl: `file://${base}`, outDir: out },
    );
    const listing = Bun.spawnSync([
      "tar",
      "-tJf",
      join(out, files[0]?.name ?? ""),
    ]).stdout.toString();
    expect(listing).toContain("/README");
  });

  test("splits an archive at the limit into numbered parts that join back", async () => {
    const base = join(dir, "up3");
    const commit = makeUpstream(base, "oven-sh/WebKit", 300_000);
    const out = join(dir, "out3");
    const p = pin("oven-sh/WebKit", commit);
    const files = await buildArchive(p, {
      baseUrl: `file://${base}`,
      outDir: out,
      limit: 100_000,
      partSize: 120_000,
    });
    expect(files.length).toBeGreaterThan(2);
    expect(files.map((f) => f.name)).toEqual(
      files.map((_, i) => `${p.asset}.${String(i).padStart(3, "0")}`),
    );
    expect(readdirSync(out).sort()).toEqual(files.map((f) => f.name));
    for (const f of files.slice(0, -1)) expect(f.size).toBe(120_000);
    const joined = Buffer.concat(
      files.map((f) => readFileSync(join(out, f.name))),
    );
    const joinedPath = join(dir, "joined.tar.gz");
    writeFileSync(joinedPath, joined);
    const listing = Bun.spawnSync([
      "tar",
      "-tzf",
      joinedPath,
    ]).stdout.toString();
    expect(listing).toContain("/blob.bin");
  });

  test("names files by their own name when the out dir is relative", async () => {
    const base = join(dir, "up6");
    const commit = makeUpstream(base, "oven-sh/tinycc");
    const previous = process.cwd();
    process.chdir(dir);
    try {
      const files = await buildArchive(pin("oven-sh/tinycc", commit), {
        baseUrl: `file://${base}`,
        outDir: "./out6",
      });
      expect(files.map((f) => f.name)).toEqual([
        `tinycc-${commit.slice(0, 12)}-source.tar.gz`,
      ]);
    } finally {
      process.chdir(previous);
    }
  });

  test("a commit upstream doesn't have fails the build", async () => {
    const base = join(dir, "up4");
    makeUpstream(base, "oven-sh/tinycc");
    await expect(
      buildArchive(pin("oven-sh/tinycc", "c".repeat(40)), {
        baseUrl: `file://${base}`,
        outDir: join(dir, "out4"),
      }),
    ).rejects.toThrow(`Could not fetch oven-sh/tinycc at ${"c".repeat(40)}`);
  });

  test("a repository upstream doesn't have fails the build", async () => {
    await expect(
      buildArchive(pin("oven-sh/missing", "d".repeat(40)), {
        baseUrl: `file://${join(dir, "nowhere")}`,
        outDir: join(dir, "out5"),
      }),
    ).rejects.toThrow("Could not fetch oven-sh/missing");
  });
});

describe("appendSums", () => {
  const files: BuiltFile[] = [
    { name: "a.tar.gz", sha256: "ab".repeat(32), size: 1 },
  ];

  test("adds sha256sum lines after the existing ones", () => {
    const path = join(dir, "SHA256SUMS");
    writeFileSync(path, `${"cd".repeat(32)}  exe.zip`);
    appendSums(path, files);
    expect(readFileSync(path, "utf8")).toBe(
      `${"cd".repeat(32)}  exe.zip\n${"ab".repeat(32)}  a.tar.gz\n`,
    );
  });

  test("a name that is already listed throws", () => {
    const path = join(dir, "SHA256SUMS-twice");
    appendSums(path, files);
    expect(() => appendSums(path, files)).toThrow(
      "SHA256SUMS already lists a.tar.gz.",
    );
  });
});

describe("release body section", () => {
  const bun = pin("oven-sh/bun", "e".repeat(40), {
    label: "Bun",
    tag: "bun-v1.2.3",
    asset: "bun-1.2.3-source.tar.gz",
  });
  const webkit = pin("oven-sh/WebKit", "f".repeat(40), {
    label: "JavaScriptCore (WebKit)",
    asset: `webkit-${"f".repeat(12)}-source.tar.xz`,
    compression: "xz",
  });
  const built: BuiltFile[] = [
    { name: bun.asset, sha256: "0".repeat(64), size: 1 },
    { name: `${webkit.asset}.000`, sha256: "1".repeat(64), size: 1 },
    { name: `${webkit.asset}.001`, sha256: "2".repeat(64), size: 1 },
  ];

  test("links each upstream commit, gives each fetch line and points at the relinking page", () => {
    const section = renderSourceSection([bun, webkit], built);
    expect(section.startsWith("### LGPL source\n")).toBe(true);
    expect(section).toContain(commitUrl(bun));
    expect(section).toContain(fetchLine(webkit));
    expect(section).toContain(
      "`bun-1.2.3-source.tar.gz`: Bun at tag `bun-v1.2.3`.",
    );
    expect(section).toContain("It is split into 2 numbered parts.");
    expect(section).toContain("docs/lgpl-relinking.md");
  });

  test("is added after the body, and a second run fails", () => {
    const section = renderSourceSection([bun], built);
    const once = withSourceSection("Body text\n", section);
    expect(once).toBe(`Body text\n\n${section.trimEnd()}\n`);
    expect(() => withSourceSection(once, section)).toThrow(
      'The release body already has a "### LGPL source" section.',
    );
  });
});
