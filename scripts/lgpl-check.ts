import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  commitUrl,
  fetchLine,
  GITHUB,
  readPins,
  type SourcePin,
} from "./lgpl-sources";
import { collectNotices, renderNotices, repoOptions } from "./notices";

const REPO_ROOT = join(import.meta.dir, "..");
const DOC_PATH = "docs/lgpl-relinking.md";
const NOTICES_PATH = "THIRD-PARTY-NOTICES.txt";

/** The notices text the release build writes. The file isn't committed, so the check renders it the same way. */
function renderedNotices(): string | null {
  const { entries, problems } = collectNotices(repoOptions());
  return problems.length > 0 ? null : renderNotices(entries);
}

/** The docs and notices text the offline check reads. A page or notices text that can't be read is null. */
export interface RepoFiles {
  doc: string | null;
  notices: string | null;
}

/**
 * The PR check, with no network. The relinking page must exist and name every pinned source asset, commit and the Bun version,
 * and the notices file must name every LGPL component (amendment 042 §7). The manifest fields themselves are `notices --check`'s job.
 */
export function repoProblems(
  pins: SourcePin[],
  bunVersion: string,
  files: RepoFiles,
): string[] {
  const problems: string[] = [];
  if (files.doc === null) {
    problems.push(`${DOC_PATH} is missing.`);
  } else {
    if (!files.doc.includes(`Bun ${bunVersion}`)) {
      problems.push(`${DOC_PATH} does not name Bun ${bunVersion}.`);
    }
    for (const pin of pins) {
      if (!files.doc.includes(pin.asset)) {
        problems.push(`${DOC_PATH} does not name the asset ${pin.asset}.`);
      }
      // Bun is pinned by its tag, which the page gives in its clone line. The other pins are bare commits.
      const ref = pin.tag ?? pin.commit;
      if (!files.doc.includes(ref)) {
        problems.push(
          `${DOC_PATH} does not give the ${pin.repo} ${pin.tag ? "tag" : "commit"} ${ref}.`,
        );
      }
    }
  }
  if (files.notices === null) {
    problems.push(
      `${NOTICES_PATH} could not be generated. Run \`bun run notices --check\` for the problems.`,
    );
  } else {
    for (const pin of pins.filter((p) => p.tag === null)) {
      if (!files.notices.includes(pin.label)) {
        problems.push(`${NOTICES_PATH} does not name ${pin.label}.`);
      }
    }
  }
  return problems;
}

/** What a release carries: its asset names, the text of `SHA256SUMS` and the body. */
export interface ReleaseContents {
  files: string[];
  sums: string;
  body: string;
}

/** The asset names a pin has in a release: the whole file, or its numbered parts. Null when neither is there or both are. */
function releaseNames(
  pin: SourcePin,
  files: string[],
  listed: Set<string>,
  body: string,
  problems: string[],
): string[] | null {
  const whole = files.includes(pin.asset);
  const prefix = `${pin.asset}.`;
  const parts = files
    .filter(
      (f) => /^\d{3}$/.test(f.slice(prefix.length)) && f.startsWith(prefix),
    )
    .sort();
  if (whole && parts.length > 0) {
    problems.push(
      `The release has ${pin.asset} and also its numbered parts. Keep one.`,
    );
    return null;
  }
  if (whole) return [pin.asset];
  if (parts.length === 0) {
    problems.push(`The release has no source asset ${pin.asset}.`);
    return null;
  }
  const missing = parts.findIndex(
    (name, i) => name !== `${prefix}${String(i).padStart(3, "0")}`,
  );
  if (missing !== -1) {
    problems.push(
      `The parts of ${pin.asset} are not numbered from 000 without a gap: ${parts.join(", ")}.`,
    );
    return null;
  }
  // SHA256SUMS and the body both say how many parts there are, so a dropped trailing part fails even when the rest are contiguous.
  const listedParts = [...listed].filter(
    (n) => n.startsWith(prefix) && /^\d{3}$/.test(n.slice(prefix.length)),
  );
  for (const name of listedParts) {
    if (!parts.includes(name)) {
      problems.push(
        `SHA256SUMS lists ${name} but the release doesn't carry it.`,
      );
    }
  }
  if (parts.length < 2) {
    problems.push(
      `${pin.asset} has ${parts.length} numbered part. A split archive has at least 2.`,
    );
  }
  if (!body.includes(`split into ${parts.length} numbered parts`)) {
    problems.push(
      `The release body does not say ${pin.asset} is split into ${parts.length} numbered parts.`,
    );
  }
  return parts;
}

/**
 * The release check, with no network. Every source asset (for a split archive, every numbered part) is attached and listed in `SHA256SUMS`,
 * and the body carries the upstream links, the `git fetch` lines and the relinking page (amendment 042 §7).
 */
export function releaseProblems(
  pins: SourcePin[],
  release: ReleaseContents,
): string[] {
  const problems: string[] = [];
  const listed = new Set(
    release.sums
      .split("\n")
      .map((line) => line.trim().split(/\s+/)[1])
      .filter((name): name is string => Boolean(name)),
  );
  for (const pin of pins) {
    const names = releaseNames(
      pin,
      release.files,
      listed,
      release.body,
      problems,
    );
    for (const name of names ?? []) {
      if (!listed.has(name)) {
        problems.push(`SHA256SUMS does not list ${name}.`);
      }
    }
    if (!release.body.includes(commitUrl(pin))) {
      problems.push(`The release body does not link ${commitUrl(pin)}.`);
    }
    if (!release.body.includes(fetchLine(pin))) {
      problems.push(`The release body does not give \`${fetchLine(pin)}\`.`);
    }
  }
  if (!release.body.includes(DOC_PATH)) {
    problems.push(`The release body does not point to ${DOC_PATH}.`);
  }
  return problems;
}

/** What the online check asks of GitHub. Tests replace it. Each answer is the resolved commit, or null when upstream doesn't have it. */
export interface Upstream {
  commit(repo: string, commit: string): Promise<string | null>;
  tag(repo: string, tag: string): Promise<string | null>;
}

/**
 * The online check (amendment 042 §7). Each pinned commit and the Bun tag must resolve on upstream, and the tag must point at the manifest's `sourceCommit`.
 * A lookup that fails for any reason is a problem, so an outage fails closed instead of passing.
 */
export async function upstreamProblems(
  pins: SourcePin[],
  upstream: Upstream,
): Promise<string[]> {
  const problems: string[] = [];
  for (const pin of pins) {
    try {
      const found = await upstream.commit(pin.repo, pin.commit);
      if (found !== pin.commit) {
        problems.push(
          `${pin.repo} commit ${pin.commit} does not resolve on upstream.`,
        );
      }
      if (pin.tag !== null) {
        const tagged = await upstream.tag(pin.repo, pin.tag);
        if (tagged === null) {
          problems.push(
            `${pin.repo} tag ${pin.tag} does not resolve on upstream.`,
          );
        } else if (tagged !== pin.commit) {
          problems.push(
            `${pin.repo} tag ${pin.tag} points at ${tagged}, not the manifest's ${pin.commit}.`,
          );
        }
      }
    } catch (error) {
      problems.push(
        `Could not check ${pin.repo}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  return problems;
}

/** GitHub's commits API and `git ls-remote`. `GITHUB_TOKEN` raises the API's rate limit when it is set. */
export const githubUpstream: Upstream = {
  async commit(repo, commit) {
    const token = process.env.GITHUB_TOKEN;
    const response = await fetch(
      `https://api.github.com/repos/${repo}/commits/${commit}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
    );
    if (response.status === 404 || response.status === 422) return null;
    if (!response.ok) {
      throw new Error(`the commits API answered HTTP ${response.status}.`);
    }
    return ((await response.json()) as { sha?: string }).sha ?? null;
  },
  async tag(repo, tag) {
    const proc = Bun.spawn(
      [
        "git",
        "ls-remote",
        `${GITHUB}/${repo}`,
        `refs/tags/${tag}`,
        `refs/tags/${tag}^{}`,
      ],
      { stdout: "pipe", stderr: "pipe" },
    );
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    if (code !== 0) throw new Error(`git ls-remote failed: ${err.trim()}`);
    const lines = out.trim().split("\n").filter(Boolean);
    // An annotated tag lists its own object and then the commit it points at, marked `^{}`. A lightweight tag lists the commit.
    const peeled = lines.find((l) => l.endsWith("^{}")) ?? lines[0];
    return peeled?.split(/\s+/)[0] ?? null;
  },
};

/** Where the online check reads a release from. Null when the repository has no release for the tag. Tests replace it. */
export interface ReleaseSource {
  get(repo: string, tag: string): Promise<ReleaseContents | null>;
}

interface ApiAsset {
  name: string;
  url: string;
}

/**
 * The GitHub releases API. A draft is only listed with a token that can write the repository, so the release workflow passes `github.token`.
 * `SHA256SUMS` is read through the asset's API URL, which works for drafts where the public download URL doesn't.
 */
export const githubRelease: ReleaseSource = {
  async get(repo, tag) {
    const token = process.env.GITHUB_TOKEN;
    const headers = {
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const list = await fetch(
      `https://api.github.com/repos/${repo}/releases?per_page=100`,
      { headers },
    );
    if (!list.ok) {
      throw new Error(`the releases API answered HTTP ${list.status}.`);
    }
    const release = (
      (await list.json()) as {
        tag_name: string;
        body: string | null;
        assets: ApiAsset[];
      }[]
    ).find((r) => r.tag_name === tag);
    if (!release) return null;
    const sumsAsset = release.assets.find((a) => a.name === "SHA256SUMS");
    let sums = "";
    if (sumsAsset) {
      const response = await fetch(sumsAsset.url, {
        headers: { ...headers, Accept: "application/octet-stream" },
      });
      if (!response.ok) {
        throw new Error(`reading SHA256SUMS answered HTTP ${response.status}.`);
      }
      sums = await response.text();
    }
    return {
      files: release.assets.map((a) => a.name),
      sums,
      body: release.body ?? "",
    };
  },
};

function readOptional(path: string): string | null {
  return existsSync(path) ? readFileSync(path, "utf8") : null;
}

const USAGE =
  "Usage: bun scripts/lgpl-check.ts [--online [--tag <release-tag> [--repo <owner/name>]]] [--release <dir> --body <release-body-file>]";

export async function run(
  args: string[],
  upstream: Upstream = githubUpstream,
  root: string = REPO_ROOT,
  notices: () => string | null = renderedNotices,
  releases: ReleaseSource = githubRelease,
): Promise<number> {
  const known = new Set(["--online", "--release", "--body", "--tag", "--repo"]);
  const argAfter = (name: string): string | undefined =>
    args[args.indexOf(name) + 1];
  const release = args.includes("--release")
    ? argAfter("--release")
    : undefined;
  const body = args.includes("--body") ? argAfter("--body") : undefined;
  const tag = args.includes("--tag") ? argAfter("--tag") : undefined;
  const repo = argAfter("--repo") ?? process.env.GITHUB_REPOSITORY;
  if (
    args.some((a) => a.startsWith("--") && !known.has(a)) ||
    (args.includes("--tag") && (!tag || !args.includes("--online"))) ||
    (tag !== undefined && !repo) ||
    (args.includes("--release") && !release) ||
    (args.includes("--body") && !body) ||
    (release === undefined) !== (body === undefined)
  ) {
    console.error(USAGE);
    return 2;
  }
  let pins: SourcePin[];
  let bunVersion: string;
  try {
    const manifestPath = join(root, "scripts/notices/bun-runtime.json");
    pins = readPins(manifestPath);
    bunVersion = (
      JSON.parse(readFileSync(manifestPath, "utf8")) as { bunVersion: string }
    ).bunVersion;
  } catch (error) {
    console.error(
      `error: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
  const problems = repoProblems(pins, bunVersion, {
    doc: readOptional(join(root, DOC_PATH)),
    notices: notices(),
  });
  if (release !== undefined && body !== undefined) {
    problems.push(
      ...releaseProblems(pins, {
        files: readdirSync(release),
        sums: readOptional(join(release, "SHA256SUMS")) ?? "",
        body: readOptional(body) ?? "",
      }),
    );
  }
  if (args.includes("--online")) {
    problems.push(...(await upstreamProblems(pins, upstream)));
    if (tag !== undefined && repo !== undefined) {
      try {
        const published = await releases.get(repo, tag);
        problems.push(
          ...(published === null
            ? [`${repo} has no release for ${tag}.`]
            : releaseProblems(pins, published)),
        );
      } catch (error) {
        problems.push(
          `Could not read the ${tag} release of ${repo}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }
  if (problems.length > 0) {
    for (const p of problems) console.error(`error: ${p}`);
    console.error(
      `LGPL check failed with ${problems.length} problem${problems.length === 1 ? "" : "s"}.`,
    );
    return 1;
  }
  console.log(`LGPL check passed for ${pins.length} source pins.`);
  return 0;
}

if (import.meta.main) {
  process.exit(await run(process.argv.slice(2)));
}
