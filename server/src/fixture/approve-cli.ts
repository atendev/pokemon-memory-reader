import { rm } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { fixtureProfiles } from "./decode";
import { loadFixture } from "./file";
import { parseGolden, parseSequenceGolden } from "./golden";
import {
  anonymizedProblems,
  compileRules,
  hackRomFieldsFor,
  narrowToFixture,
  PLAIN_ANONYMIZED_RULES,
  romDependentProblems,
  romFieldsFor,
  SEQUENCE_ANONYMIZED_RULES,
  sequenceRoot,
  unresolvedProblems,
} from "./golden-checks";
import { loadSequence } from "./sequence";

export const APPROVE_USAGE = `Usage: bun run fixture:approve <profile-id> <state-slug> --verified <path,...>

  --verified <path,...>   the fields you checked against the game, comma separated
                          (a sequence golden's paths start with a frame: frames[2].battle.active).
                          An empty value approves a golden with nothing verified.

Only the owner runs this. It turns <slug>.expected.draft.json (or <slug>.sequence.expected.draft.json)
into the approved golden. It records no name and no date.`;

export interface ApproveDeps {
  /** Holds one folder per profile. */
  readonly fixturesDir: string;
  readonly print: (line: string) => void;
}

class UsageError extends Error {}
/** A promotion the tool declines. Nothing is written. */
class Refusal extends Error {}

interface Request {
  readonly profileId: string;
  readonly slug: string;
  readonly verified: readonly string[];
}

function parse(argv: readonly string[]): Request {
  let parsed: ReturnType<typeof parseCli>;
  try {
    parsed = parseCli(argv);
  } catch (error) {
    throw new UsageError((error as Error).message);
  }
  const [profileId, slug, ...rest] = parsed.positionals;
  if (!profileId || !slug || rest.length > 0)
    throw new UsageError("Give a profile ID and a state slug.");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
    throw new UsageError(`The slug ${slug} isn't kebab-case.`);
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(profileId))
    throw new UsageError(`${profileId} isn't a profile ID.`);
  const list = parsed.values.verified;
  if (list === undefined)
    throw new UsageError(
      "Give the fields you checked with --verified. An empty value (--verified '') approves with none.",
    );
  const verified = list
    .split(",")
    .map((path) => path.trim())
    .filter((path) => path !== "");
  return { profileId, slug, verified: [...new Set(verified)] };
}

const parseCli = (argv: readonly string[]) =>
  parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: { verified: { type: "string" } },
  });

const exists = (path: string) => Bun.file(path).exists();

/**
 * `bun run fixture:approve` promotes a draft golden for a plain fixture or a sequence (ticket 130).
 * It refuses, writing nothing, when the approved file exists, a path isn't in the golden, a path is
 * ROM-dependent, or a path names a field the anonymizer rewrote. Returns the exit code: 0 promoted,
 * 1 refused or failed, 2 bad arguments.
 */
async function approve(request: Request, deps: ApproveDeps): Promise<void> {
  const { profileId, slug } = request;
  let { verified } = request;
  const narrow = (resources: unknown, prefix = "") => {
    const narrowed = verified.flatMap((path) =>
      narrowToFixture(path, resources, hackFields, prefix),
    );
    if (narrowed.join() !== verified.join())
      deps.print(
        "Narrowed to the fields a fixture holds: names and move data this hack reads from its ROM are left out.",
      );
    verified = narrowed;
  };
  const dir = join(deps.fixturesDir, profileId);
  const plain = {
    draft: join(dir, `${slug}.expected.draft.json`),
    approved: join(dir, `${slug}.expected.json`),
    source: join(dir, `${slug}.fixture.json`),
  };
  const sequence = {
    draft: join(dir, `${slug}.sequence.expected.draft.json`),
    approved: join(dir, `${slug}.sequence.expected.json`),
    source: join(dir, `${slug}.sequence.json`),
  };
  const [hasPlain, hasSequence] = await Promise.all([
    exists(plain.draft),
    exists(sequence.draft),
  ]);
  if (hasPlain && hasSequence)
    throw new Refusal(
      `${slug} has both a plain draft and a sequence draft. A slug names one or the other, so remove the one you don't mean.`,
    );
  if (!hasPlain && !hasSequence)
    throw new Refusal(
      `No draft for ${profileId}/${slug}. Looked for ${slug}.expected.draft.json and ${slug}.sequence.expected.draft.json.`,
    );
  const files = hasSequence ? sequence : plain;
  if (await exists(files.approved))
    throw new Refusal(
      `${files.approved} already exists. Remove it first if you mean to approve again.`,
    );
  if (!(await exists(files.source)))
    throw new Refusal(`The draft has no ${files.source} beside it.`);

  const text = await Bun.file(files.draft).text();
  const profile = fixtureProfiles().get(profileId);
  const romFields = romFieldsFor(profile);
  const hackFields = hackRomFieldsFor(profile);
  const problems: string[] = [];
  let anonymized: boolean;
  let golden: unknown;
  if (hasSequence) {
    const parsed = parseSequenceGolden(text, files.draft);
    anonymized = (await loadSequence(files.source)).anonymized;
    const root = sequenceRoot(parsed.frames);
    narrow(root, "frames[*]");
    const rules = compileRules(romFields, "frames[*]");
    problems.push(
      ...unresolvedProblems(verified, root, rules),
      ...romDependentProblems(verified, root, rules),
      ...(anonymized
        ? anonymizedProblems(verified, root, SEQUENCE_ANONYMIZED_RULES)
        : []),
    );
    golden = { frames: parsed.frames, verified };
  } else {
    const parsed = parseGolden(text, files.draft);
    anonymized = (await loadFixture(files.source)).anonymized;
    const rules = compileRules(romFields);
    narrow(parsed.resources);
    problems.push(
      ...unresolvedProblems(verified, parsed.resources, rules),
      ...romDependentProblems(verified, parsed.resources, rules),
      ...(anonymized
        ? anonymizedProblems(verified, parsed.resources, PLAIN_ANONYMIZED_RULES)
        : []),
    );
    golden = { resources: parsed.resources, verified };
  }
  if (problems.length > 0)
    throw new Refusal(
      `Not approved:\n${problems.map((p) => `  ${p}`).join("\n")}`,
    );

  await Bun.write(files.approved, `${JSON.stringify(golden, null, 2)}\n`);
  await rm(files.draft);
  deps.print(
    `Approved ${files.approved} with ${verified.length} verified path${verified.length === 1 ? "" : "s"}.`,
  );
}

export async function runApprove(
  argv: readonly string[],
  deps: ApproveDeps,
): Promise<number> {
  try {
    await approve(parse(argv), deps);
    return 0;
  } catch (error) {
    deps.print((error as Error).message);
    if (!(error instanceof UsageError)) return 1;
    deps.print(APPROVE_USAGE);
    return 2;
  }
}
