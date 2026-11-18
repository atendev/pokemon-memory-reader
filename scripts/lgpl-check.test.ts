import { afterAll, describe, expect, spyOn, test } from "bun:test";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type ReleaseSource,
  releaseProblems,
  repoProblems,
  run,
  type Upstream,
  upstreamProblems,
} from "./lgpl-check";
import {
  type BuiltFile,
  commitUrl,
  fetchLine,
  readPins,
  renderSourceSection,
  type SourcePin,
} from "./lgpl-sources";
import { collectNotices, renderNotices, repoOptions } from "./notices";

const dir = mkdtempSync(join(tmpdir(), "lgpl-check-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const repoRoot = join(import.meta.dir, "..");
const pins = readPins();
const webkit = pins.find((p) => p.repo === "oven-sh/WebKit") as SourcePin;

function built(): BuiltFile[] {
  return pins.map((p) => ({ name: p.asset, sha256: "0".repeat(64), size: 1 }));
}

function release(
  overrides: Partial<{ files: string[]; sums: string; body: string }> = {},
) {
  const files = built();
  return {
    files: files.map((f) => f.name),
    sums: files.map((f) => `${f.sha256}  ${f.name}`).join("\n"),
    body: renderSourceSection(pins, files),
    ...overrides,
  };
}

describe("repoProblems", () => {
  const doc = readFileSync(join(repoRoot, "docs/lgpl-relinking.md"), "utf8");
  const notices = renderNotices(collectNotices(repoOptions()).entries);

  test("passes for the committed relinking page and notices", () => {
    expect(repoProblems(pins, "1.4.2", { doc, notices })).toEqual([]);
  });

  test("a missing page and a missing notices file are problems", () => {
    expect(repoProblems(pins, "1.4.2", { doc: null, notices: null })).toEqual([
      "docs/lgpl-relinking.md is missing.",
      "THIRD-PARTY-NOTICES.txt could not be generated. Run `bun run notices --check` for the problems.",
    ]);
  });

  test("a page for another Bun version, asset or commit is a problem", () => {
    const stale = doc
      .replaceAll("Bun 1.4.2", "Bun 1.3.0")
      .replaceAll(webkit.asset, "webkit-old-source.tar.xz")
      .replaceAll(webkit.commit, "0".repeat(40));
    expect(repoProblems(pins, "1.4.2", { doc: stale, notices })).toEqual([
      "docs/lgpl-relinking.md does not name Bun 1.4.2.",
      `docs/lgpl-relinking.md does not name the asset ${webkit.asset}.`,
      `docs/lgpl-relinking.md does not give the oven-sh/WebKit commit ${webkit.commit}.`,
    ]);
  });

  test("a page that drops the Bun tag is a problem", () => {
    expect(
      repoProblems(pins, "1.4.2", {
        doc: doc.replaceAll("bun-v1.4.2", "bun-v0"),
        notices,
      }),
    ).toEqual([
      "docs/lgpl-relinking.md does not give the oven-sh/bun tag bun-v1.4.2.",
    ]);
  });

  test("a notices file that leaves out an LGPL component is a problem", () => {
    const without = notices.replaceAll("JavaScriptCore (WebKit)", "x");
    expect(repoProblems(pins, "1.4.2", { doc, notices: without })).toEqual([
      "THIRD-PARTY-NOTICES.txt does not name JavaScriptCore (WebKit).",
    ]);
  });
});

describe("releaseProblems", () => {
  test("passes when every asset is attached, listed and linked", () => {
    expect(releaseProblems(pins, release())).toEqual([]);
  });

  test("a missing source asset is a problem", () => {
    const r = release();
    r.files = r.files.filter((f) => f !== webkit.asset);
    expect(releaseProblems(pins, r)).toEqual([
      `The release has no source asset ${webkit.asset}.`,
    ]);
  });

  test("an asset that SHA256SUMS doesn't list is a problem", () => {
    const r = release();
    r.sums = r.sums.split("\n").slice(1).join("\n");
    expect(releaseProblems(pins, r)).toEqual([
      `SHA256SUMS does not list ${pins[0]?.asset}.`,
    ]);
  });

  test("a body with no upstream link, fetch line or relinking page is a problem", () => {
    const problems = releaseProblems(pins, release({ body: "Nothing here" }));
    expect(problems).toContain(
      `The release body does not link ${commitUrl(webkit)}.`,
    );
    expect(problems).toContain(
      `The release body does not give \`${fetchLine(webkit)}\`.`,
    );
    expect(problems).toContain(
      "The release body does not point to docs/lgpl-relinking.md.",
    );
  });

  describe("a split archive", () => {
    const parts = [0, 1, 2].map(
      (n) => `${webkit.asset}.${String(n).padStart(3, "0")}`,
    );
    const others = built()
      .filter((f) => f.name !== webkit.asset)
      .map((f) => f.name);
    function withParts(
      names: string[],
      sums = names,
      partCount = names.length,
    ): ReturnType<typeof release> {
      const r = release();
      r.files = [...others, ...names];
      r.sums = [...others, ...sums]
        .map((n) => `${"0".repeat(64)}  ${n}`)
        .join("\n");
      // The body is written by the build script, so it says how many parts the build made.
      r.body = renderSourceSection(pins, [
        ...built().filter((f) => f.name !== webkit.asset),
        ...Array.from({ length: partCount }, (_, i) => ({
          name: `${webkit.asset}.${String(i).padStart(3, "0")}`,
          sha256: "0".repeat(64),
          size: 1,
        })),
      ]);
      return r;
    }

    test("passes with every part attached and listed", () => {
      expect(releaseProblems(pins, withParts(parts))).toEqual([]);
    });

    test("a part with a gap in the numbering is a problem", () => {
      const problems = releaseProblems(
        pins,
        withParts([parts[0] as string, parts[2] as string]),
      );
      expect(problems).toEqual([
        `The parts of ${webkit.asset} are not numbered from 000 without a gap: ${parts[0]}, ${parts[2]}.`,
      ]);
    });

    test("a part that SHA256SUMS doesn't list is a problem", () => {
      expect(
        releaseProblems(pins, withParts(parts, parts.slice(0, 2))),
      ).toEqual([`SHA256SUMS does not list ${parts[2]}.`]);
    });

    test("a dropped trailing part fails even though the rest are contiguous", () => {
      const problems = releaseProblems(
        pins,
        withParts(parts.slice(0, 2), parts, parts.length),
      );
      expect(problems).toEqual([
        `SHA256SUMS lists ${parts[2]} but the release doesn't carry it.`,
        `The release body does not say ${webkit.asset} is split into 2 numbered parts.`,
      ]);
    });

    test("a dropped trailing part fails when SHA256SUMS lost it too, because the body count disagrees", () => {
      const problems = releaseProblems(
        pins,
        withParts(parts.slice(0, 2), parts.slice(0, 2), parts.length),
      );
      expect(problems).toEqual([
        `The release body does not say ${webkit.asset} is split into 2 numbered parts.`,
      ]);
    });

    test("one lone part is a problem", () => {
      expect(releaseProblems(pins, withParts(parts.slice(0, 1)))).toEqual([
        `${webkit.asset} has 1 numbered part. A split archive has at least 2.`,
      ]);
    });

    test("the whole file next to its parts is a problem", () => {
      const r = withParts(parts);
      r.files.push(webkit.asset);
      expect(releaseProblems(pins, r)).toEqual([
        `The release has ${webkit.asset} and also its numbered parts. Keep one.`,
      ]);
    });
  });
});

describe("upstreamProblems", () => {
  const bun = pins[0] as SourcePin;
  const good: Upstream = {
    commit: async (_repo, commit) => commit,
    tag: async () => bun.commit,
  };

  test("passes when every commit and the Bun tag resolve", async () => {
    expect(await upstreamProblems(pins, good)).toEqual([]);
  });

  test("a pinned commit that doesn't resolve is a problem", async () => {
    const upstream: Upstream = {
      ...good,
      commit: async (repo, commit) =>
        repo === "oven-sh/WebKit" ? null : commit,
    };
    expect(await upstreamProblems(pins, upstream)).toEqual([
      `oven-sh/WebKit commit ${webkit.commit} does not resolve on upstream.`,
    ]);
  });

  test("a missing Bun tag is a problem", async () => {
    expect(
      await upstreamProblems(pins, { ...good, tag: async () => null }),
    ).toEqual(["oven-sh/bun tag bun-v1.4.2 does not resolve on upstream."]);
  });

  test("a Bun tag that points at another commit is a problem", async () => {
    expect(
      await upstreamProblems(pins, {
        ...good,
        tag: async () => "9".repeat(40),
      }),
    ).toEqual([
      `oven-sh/bun tag bun-v1.4.2 points at ${"9".repeat(40)}, not the manifest's ${bun.commit}.`,
    ]);
  });

  test("a lookup that throws fails the check instead of passing it", async () => {
    const upstream: Upstream = {
      ...good,
      commit: async () => {
        throw new Error("the commits API answered HTTP 503.");
      },
    };
    const problems = await upstreamProblems(pins, upstream);
    expect(problems.length).toBe(pins.length);
    expect(problems[0]).toBe(
      "Could not check oven-sh/bun: the commits API answered HTTP 503.",
    );
  });
});

describe("run", () => {
  /** A copy of the files the check reads, so a test can break one. */
  function sandbox(name: string): string {
    const root = join(dir, name);
    mkdirSync(join(root, "docs"), { recursive: true });
    mkdirSync(join(root, "scripts/notices"), { recursive: true });
    cpSync(
      join(repoRoot, "scripts/notices/bun-runtime.json"),
      join(root, "scripts/notices/bun-runtime.json"),
    );
    cpSync(
      join(repoRoot, "docs/lgpl-relinking.md"),
      join(root, "docs/lgpl-relinking.md"),
    );
    return root;
  }
  const noNetwork: Upstream = {
    commit: async () => {
      throw new Error("the offline check must not use the network");
    },
    tag: async () => {
      throw new Error("the offline check must not use the network");
    },
  };

  test("the offline check passes on the committed repo and never touches the network", async () => {
    const log = spyOn(console, "log").mockImplementation(() => {});
    expect(await run([], noNetwork)).toBe(0);
    log.mockRestore();
  });

  test("a broken relinking page fails the offline check", async () => {
    const root = sandbox("run-broken");
    writeFileSync(
      join(root, "docs/lgpl-relinking.md"),
      "Old page for Bun 1.0.0",
    );
    const error = spyOn(console, "error").mockImplementation(() => {});
    expect(
      await run([], noNetwork, root, () =>
        renderNotices(collectNotices(repoOptions()).entries),
      ),
    ).toBe(1);
    expect(error.mock.calls.flat().join("\n")).toContain(
      "docs/lgpl-relinking.md does not name Bun 1.4.2.",
    );
    error.mockRestore();
  });

  test("--release checks the directory and the body", async () => {
    const out = join(dir, "run-release");
    mkdirSync(out);
    const r = release();
    for (const name of r.files) writeFileSync(join(out, name), "x");
    writeFileSync(join(out, "SHA256SUMS"), r.sums);
    const body = join(dir, "run-release-body.md");
    writeFileSync(body, r.body);
    const log = spyOn(console, "log").mockImplementation(() => {});
    expect(await run(["--release", out, "--body", body], noNetwork)).toBe(0);
    rmSync(join(out, webkit.asset));
    const error = spyOn(console, "error").mockImplementation(() => {});
    expect(await run(["--release", out, "--body", body], noNetwork)).toBe(1);
    expect(error.mock.calls.flat().join("\n")).toContain(
      `The release has no source asset ${webkit.asset}.`,
    );
    log.mockRestore();
    error.mockRestore();
  });

  test("--online uses the upstream lookup, and an unresolved commit fails", async () => {
    const log = spyOn(console, "log").mockImplementation(() => {});
    const error = spyOn(console, "error").mockImplementation(() => {});
    const upstream: Upstream = {
      commit: async () => null,
      tag: async () => null,
    };
    expect(await run(["--online"], upstream)).toBe(1);
    expect(error.mock.calls.flat().join("\n")).toContain(
      "does not resolve on upstream",
    );
    log.mockRestore();
    error.mockRestore();
  });

  describe("--online --tag reads the release from GitHub", () => {
    const resolves: Upstream = {
      commit: async (_repo, commit) => commit,
      tag: async () => pins[0]?.commit ?? null,
    };

    test("passes when the release carries every source asset", async () => {
      const log = spyOn(console, "log").mockImplementation(() => {});
      const releases: ReleaseSource = { get: async () => release() };
      expect(
        await run(
          ["--online", "--tag", "v2.0.0-beta.1", "--repo", "o/r"],
          resolves,
          repoRoot,
          undefined,
          releases,
        ),
      ).toBe(0);
      log.mockRestore();
    });

    test("fails when a source asset is missing from the release", async () => {
      const error = spyOn(console, "error").mockImplementation(() => {});
      const missing = release();
      missing.files = missing.files.filter((f) => f !== webkit.asset);
      const releases: ReleaseSource = { get: async () => missing };
      expect(
        await run(
          ["--online", "--tag", "v2.0.0-beta.1", "--repo", "o/r"],
          resolves,
          repoRoot,
          undefined,
          releases,
        ),
      ).toBe(1);
      expect(error.mock.calls.flat().join("\n")).toContain(
        `The release has no source asset ${webkit.asset}.`,
      );
      error.mockRestore();
    });

    test("fails when there is no release for the tag or the lookup throws", async () => {
      const error = spyOn(console, "error").mockImplementation(() => {});
      const args = ["--online", "--tag", "v9", "--repo", "o/r"];
      expect(
        await run(args, resolves, repoRoot, undefined, {
          get: async () => null,
        }),
      ).toBe(1);
      expect(error.mock.calls.flat().join("\n")).toContain(
        "o/r has no release for v9.",
      );
      expect(
        await run(args, resolves, repoRoot, undefined, {
          get: async () => {
            throw new Error("the releases API answered HTTP 500.");
          },
        }),
      ).toBe(1);
      expect(error.mock.calls.flat().join("\n")).toContain(
        "Could not read the v9 release of o/r: the releases API answered HTTP 500.",
      );
      error.mockRestore();
    });

    test("--tag without --online is a usage error", async () => {
      const error = spyOn(console, "error").mockImplementation(() => {});
      expect(await run(["--tag", "v9", "--repo", "o/r"], resolves)).toBe(2);
      error.mockRestore();
    });
  });

  test("an unknown flag prints the usage and exits 2", async () => {
    const error = spyOn(console, "error").mockImplementation(() => {});
    expect(await run(["--nope"], noNetwork)).toBe(2);
    expect(await run(["--release", "dir"], noNetwork)).toBe(2);
    error.mockRestore();
  });
});
