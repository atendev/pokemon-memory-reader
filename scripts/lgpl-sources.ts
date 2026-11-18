import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { needsLgplTerm } from "./notices";

export const MANIFEST_PATH = join(import.meta.dir, "notices/bun-runtime.json");
export const GITHUB = "https://github.com";
/** GitHub refuses release assets of 2 GiB or more (amendment 042 §4). */
export const ASSET_LIMIT = 2 * 1024 ** 3;
/** The same size as `split -b 1900M`. */
export const PART_SIZE = 1900 * 1024 ** 2;
const SECTION_HEADING = "### LGPL source";

/** One upstream source the release carries: Bun at its tag, or an LGPL component at its pinned commit. */
export interface SourcePin {
  /** How the release body names it, such as `Bun` or `JavaScriptCore (WebKit)`. */
  label: string;
  repo: string;
  commit: string;
  /** Set for Bun only, whose pin is a release tag. */
  tag: string | null;
  /** The release asset's name, without any part suffix. */
  asset: string;
  compression: "gz" | "xz";
}

interface ManifestFile {
  bunVersion: string;
  sourceTag: string;
  sourceCommit: string;
  components: {
    name: string;
    spdx: string;
    displayName?: string;
    upstream?: { repo?: string; commit?: string };
  }[];
}

const SHA_PATTERN = /^[0-9a-f]{40}$/;

/**
 * The sources a release must carry, read from the Bun runtime manifest: Bun at its tag, then every LGPL component at its upstream commit.
 * The rule follows the license expression, so a Bun upgrade that adds an LGPL component adds its source here without a code change.
 */
export function readPins(manifestPath: string = MANIFEST_PATH): SourcePin[] {
  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as ManifestFile;
  const problems: string[] = [];
  if (!SHA_PATTERN.test(manifest.sourceCommit ?? "")) {
    problems.push("sourceCommit is not a full 40-character commit.");
  }
  if (!manifest.sourceTag || !manifest.bunVersion) {
    problems.push("bunVersion and sourceTag are required.");
  }
  const pins: SourcePin[] = [
    {
      label: "Bun",
      repo: "oven-sh/bun",
      commit: manifest.sourceCommit,
      tag: manifest.sourceTag,
      asset: `bun-${manifest.bunVersion}-source.tar.gz`,
      compression: "gz",
    },
  ];
  for (const c of manifest.components) {
    if (!needsLgplTerm(c.spdx)) continue;
    const repo = c.upstream?.repo;
    const commit = c.upstream?.commit;
    if (!repo || !commit || !SHA_PATTERN.test(commit)) {
      problems.push(
        `LGPL component ${c.name} needs upstream.repo and a full upstream.commit.`,
      );
      continue;
    }
    // WebKit is the large one, so it gets xz. The rest use gzip.
    const compression = /(^|\/)WebKit$/.test(repo) ? "xz" : "gz";
    const short = commit.slice(0, 12);
    const base = repo.split("/").pop()?.toLowerCase() ?? repo;
    pins.push({
      label: c.displayName ?? c.name,
      repo,
      commit,
      tag: null,
      asset: `${base}-${short}-source.tar.${compression}`,
      compression,
    });
  }
  if (problems.length > 0) throw new Error(problems.join("\n"));
  return pins;
}

/** The name of the folder inside an archive, and the stem of the asset name. */
function archiveRoot(pin: SourcePin): string {
  return pin.asset.replace(/-source\.tar\.(gz|xz)$/, "");
}

export interface BuiltFile {
  name: string;
  sha256: string;
  size: number;
}

export interface BuildOptions {
  /** Where upstream repositories live. Tests point it at local repositories. */
  baseUrl?: string;
  outDir: string;
  /** Splits at this size instead of `ASSET_LIMIT`. Tests lower it. */
  limit?: number;
  partSize?: number;
}

async function exec(cmd: string[], cwd?: string): Promise<string> {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) {
    throw new Error(`${cmd.join(" ")} exited ${code}: ${stderr.trim()}`);
  }
  return stdout;
}

function sha256(path: string): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha256");
  return (async () => {
    for await (const chunk of Bun.file(path).stream()) hasher.update(chunk);
    return hasher.digest("hex");
  })();
}

/** Writes a file's bytes as numbered parts `<path>.000`, `.001` and so on, then removes the whole file. */
function splitFile(path: string, partSize: number): string[] {
  const chunk = Buffer.allocUnsafe(Math.min(partSize, 64 * 1024 ** 2));
  const input = openSync(path, "r");
  const parts: string[] = [];
  try {
    for (let n = 0; ; n++) {
      const part = `${path}.${String(n).padStart(3, "0")}`;
      const output = openSync(part, "w");
      let written = 0;
      try {
        while (written < partSize) {
          const want = Math.min(chunk.length, partSize - written);
          const got = readSync(input, chunk, 0, want, null);
          if (got === 0) break;
          writeSync(output, chunk, 0, got);
          written += got;
        }
      } finally {
        closeSync(output);
      }
      if (written === 0) {
        rmSync(part);
        break;
      }
      parts.push(part);
    }
  } finally {
    closeSync(input);
  }
  rmSync(path);
  return parts;
}

/**
 * Fetches one pin from upstream with `git fetch --depth 1` and writes its archive, split into numbered parts when it reaches the asset limit.
 * A failed fetch, or a fetch that returns a different commit, throws so the release fails.
 */
export async function buildArchive(
  pin: SourcePin,
  opts: BuildOptions,
): Promise<BuiltFile[]> {
  const base = opts.baseUrl ?? GITHUB;
  const work = mkdtempSync(join(tmpdir(), "lgpl-sources-"));
  try {
    await exec(["git", "init", "-q", work]);
    try {
      await exec([
        "git",
        "-C",
        work,
        "fetch",
        "-q",
        "--depth",
        "1",
        `${base}/${pin.repo}`,
        pin.commit,
      ]);
    } catch (error) {
      throw new Error(
        `Could not fetch ${pin.repo} at ${pin.commit}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    const fetched = (
      await exec(["git", "-C", work, "rev-parse", "FETCH_HEAD^{commit}"])
    ).trim();
    if (fetched !== pin.commit) {
      throw new Error(
        `Fetching ${pin.repo} at ${pin.commit} returned ${fetched}.`,
      );
    }
    mkdirSync(opts.outDir, { recursive: true });
    const finalPath = join(opts.outDir, pin.asset);
    const partial = `${finalPath}.partial`;
    const compressor = pin.compression === "xz" ? "xz -T0 -c" : "gzip -n -c";
    await exec([
      "bash",
      "-c",
      `set -o pipefail; git -C "$1" archive --format=tar --prefix="$2/" FETCH_HEAD | ${compressor} > "$3"`,
      "bash",
      work,
      archiveRoot(pin),
      partial,
    ]);
    renameSync(partial, finalPath);
    const names =
      statSync(finalPath).size >= (opts.limit ?? ASSET_LIMIT)
        ? splitFile(finalPath, opts.partSize ?? PART_SIZE)
        : [finalPath];
    return await Promise.all(
      names.map(async (path) => ({
        name: basename(path),
        sha256: await sha256(path),
        size: statSync(path).size,
      })),
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** One `sha256sum` line per file, in the format `SHA256SUMS` uses. */
export function sumsLines(files: BuiltFile[]): string {
  return files.map((f) => `${f.sha256}  ${f.name}\n`).join("");
}

/** Adds the files to `SHA256SUMS`. A name that is already listed throws, so a rerun can't double a line. */
export function appendSums(sumsPath: string, files: BuiltFile[]): void {
  const existing = existsSync(sumsPath) ? readFileSync(sumsPath, "utf8") : "";
  const listed = new Set(
    existing
      .split("\n")
      .map((line) => line.split(/\s+/)[1])
      .filter(Boolean),
  );
  for (const f of files) {
    if (listed.has(f.name)) {
      throw new Error(`SHA256SUMS already lists ${f.name}.`);
    }
  }
  appendFileSync(
    sumsPath,
    existing === "" || existing.endsWith("\n") ? "" : "\n",
  );
  appendFileSync(sumsPath, sumsLines(files));
}

/** The upstream commit page for a pin, which the release body links. */
export function commitUrl(pin: SourcePin): string {
  return `${GITHUB}/${pin.repo}/commit/${pin.commit}`;
}

/** The `git fetch` line that gets a pin from upstream. */
export function fetchLine(pin: SourcePin): string {
  return `git fetch --depth 1 ${GITHUB}/${pin.repo} ${pin.commit}`;
}

/**
 * The release body section for the LGPL source: where each asset is, the upstream commits and the relinking page (amendment 042 §5).
 * `files` are the files the release carries, so a split archive is described by its part count.
 */
export function renderSourceSection(
  pins: SourcePin[],
  files: BuiltFile[],
): string {
  const assetLines = pins.map((pin) => {
    const parts = files.filter((f) => f.name.startsWith(`${pin.asset}.`));
    const what = pin.tag
      ? `${pin.label} at tag \`${pin.tag}\``
      : `${pin.label} at commit \`${pin.commit.slice(0, 12)}\``;
    const split =
      parts.length > 0
        ? ` It is split into ${parts.length} numbered parts. Join them with \`cat ${pin.asset}.* > ${pin.asset}\`.`
        : "";
    return `- \`${pin.asset}\`: ${what}.${split}`;
  });
  const upstreamLines = pins.map(
    (pin) => `- [${pin.repo} at ${pin.commit.slice(0, 12)}](${commitUrl(pin)})`,
  );
  return [
    SECTION_HEADING,
    "",
    "The Bun runtime inside these executables statically links JavaScriptCore (WebKit) and tinycc under the GNU LGPL. Their source is attached to this release and listed in `SHA256SUMS`:",
    "",
    ...assetLines,
    "",
    "The same source from upstream:",
    "",
    ...upstreamLines,
    "",
    "```sh",
    ...pins.map(fetchLine),
    "```",
    "",
    "To rebuild Bun with a modified library and relink this program, follow `docs/lgpl-relinking.md` in the source of this release's tag.",
    "",
  ].join("\n");
}

/** Adds the section after the body, separated by one blank line. A second run fails instead of doubling the section. */
export function withSourceSection(body: string, section: string): string {
  if (body.includes(SECTION_HEADING)) {
    throw new Error(
      `The release body already has a "${SECTION_HEADING}" section.`,
    );
  }
  return `${body.trimEnd()}\n\n${section.trimEnd()}\n`;
}

const USAGE =
  "Usage: bun scripts/lgpl-sources.ts <out-dir> [--sums <SHA256SUMS>] [--body <release-body-file>]";

async function main(args: string[]): Promise<number> {
  const [outDir, ...rest] = args;
  const flag = (name: string): string | undefined => {
    const i = rest.indexOf(name);
    return i === -1 ? undefined : rest[i + 1];
  };
  const sums = flag("--sums");
  const body = flag("--body");
  if (
    !outDir ||
    outDir.startsWith("--") ||
    rest.some((a) => a.startsWith("--") && a !== "--sums" && a !== "--body") ||
    (rest.includes("--sums") && !sums) ||
    (rest.includes("--body") && !body)
  ) {
    console.error(USAGE);
    return 2;
  }
  try {
    const pins = readPins();
    const files: BuiltFile[] = [];
    for (const pin of pins) {
      console.log(`Fetching ${pin.repo} at ${pin.commit}`);
      const built = await buildArchive(pin, { outDir });
      for (const f of built) console.log(`  ${f.name} (${f.size} bytes)`);
      files.push(...built);
    }
    if (sums) appendSums(sums, files);
    if (body) {
      writeFileSync(
        body,
        withSourceSection(
          readFileSync(body, "utf8"),
          renderSourceSection(pins, files),
        ),
      );
    }
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (import.meta.main) {
  process.exit(await main(process.argv.slice(2)));
}
