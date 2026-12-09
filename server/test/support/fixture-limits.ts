import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { FIXTURE_MAX_BYTES, SEQUENCE_MAX_BYTES } from "../../src/fixture/file";

/** What a file under `fixtures/` may be called, and how big it may get. */
interface FileKind {
  readonly suffix: string;
  readonly name: string;
  readonly cap: number;
  readonly fix: string;
}

/**
 * Spec §12.1 caps a fixture at 256 KB and a sequence file at 1 MB. It sets no cap for a golden, so
 * goldens and drafts get the sequence cap as a backstop. The order matters: the longer suffix first.
 */
export const FILE_KINDS: readonly FileKind[] = [
  {
    suffix: ".expected.draft.json",
    name: "draft golden",
    cap: SEQUENCE_MAX_BYTES,
    fix: "A golden this size is probably holding more than decoded resources.",
  },
  {
    suffix: ".expected.json",
    name: "golden",
    cap: SEQUENCE_MAX_BYTES,
    fix: "A golden this size is probably holding more than decoded resources.",
  },
  {
    suffix: ".fixture.json",
    name: "fixture file",
    cap: FIXTURE_MAX_BYTES,
    fix: "Capture fewer regions, or split the state into two fixtures.",
  },
  {
    suffix: ".sequence.json",
    name: "sequence file",
    cap: SEQUENCE_MAX_BYTES,
    fix: "Keep fewer frames, or split the sequence.",
  },
];

const kb = (bytes: number) => `${Math.ceil(bytes / 1024)} KB`;

/** A file's size problem, or null when it is within its cap. `path` is how the message names the file. */
export function sizeProblem(path: string, size: number): string | null {
  const kind = FILE_KINDS.find((k) => path.endsWith(k.suffix));
  if (kind === undefined || size <= kind.cap) return null;
  return `${path} is ${kb(size)}, over the ${kb(kind.cap)} cap for a ${kind.name} (spec §12.1). ${kind.fix} No Git LFS.`;
}

const walk = (dir: string): string[] => {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names.sort().flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
};

/**
 * Every size and name problem under `root`, with paths relative to `base`. With `strict`, a file
 * under `root` that is no fixture, golden or sequence also fails, because a savestate or a RAM dump
 * has to stay local (spec §12.2). Markdown notes are allowed, and so are `.ts` files beside the
 * profile folders (the guard's own code).
 */
export function limitProblems(
  root: string,
  base: string,
  strict = false,
): string[] {
  return walk(root).flatMap((path) => {
    const name = relative(base, path);
    const known = FILE_KINDS.some((k) => path.endsWith(k.suffix));
    if (known) return sizeProblem(name, statSync(path).size) ?? [];
    const atRoot = relative(root, path).split(/[\\/]/).length === 1;
    const allowed = path.endsWith(".md") || (atRoot && path.endsWith(".ts"));
    if (strict && !allowed)
      return [
        `${name} is not a fixture, golden or sequence file. Savestates and RAM dumps stay local and gitignored (spec §12.2)`,
      ];
    return [];
  });
}
