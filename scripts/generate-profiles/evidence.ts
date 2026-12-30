export type SignatureEvidence = "owner" | "chain" | "unconfirmed";

/** One passing check on the owner's ROM: a retail signature, or a hack's species table. Hashes only, never ROM bytes. */
export interface LedgerEntry {
  readonly profileId: string;
  readonly sha1: string;
  /** `YYYY-MM-DD`, UTC. */
  readonly date: string;
  /** Set on a hack check, with the official profile whose signature failed on the ROM (amendment 023). */
  readonly check?: "hack";
  readonly base?: string;
}

/**
 * One failed owner check: the owner's retail ROM, a revision the profile lists, didn't match the profile's
 * signature words. It blocks every profile from `repo` until a later pass for the same profile and ROM clears it.
 */
export interface FailureEntry {
  readonly profileId: string;
  /** The pret repo the profile's symbols come from, so the block reaches every revision from it. */
  readonly repo: string;
  readonly sha1: string;
  /** `YYYY-MM-DD`, UTC, of the first failure. */
  readonly date: string;
}

/** The parts of a shipped official profile that decide its evidence level. */
export interface RatedProfile {
  readonly id: string;
  /** The pret repo the profile's symbols come from. One owned revision confirms the generator's mapping for the whole repo. */
  readonly repo: string;
  /** `identify.sha1`. */
  readonly sha1: readonly string[];
}

const SHA1 = /^[0-9a-f]{40}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = ["date", "profileId", "sha1"];

function checkEntry(value: unknown, where: string): LedgerEntry {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error(`${where} is not an object`);
  const keys = Object.keys(value).sort();
  const wanted = "check" in value ? [...KEYS, "base", "check"].sort() : KEYS;
  if (keys.join() !== wanted.join())
    throw new Error(`${where} must have exactly ${wanted.join(", ")}`);
  const { profileId, sha1, date, check, base } = value as Record<
    string,
    unknown
  >;
  if (typeof profileId !== "string" || profileId === "")
    throw new Error(`${where} has no profileId`);
  if (typeof sha1 !== "string" || !SHA1.test(sha1))
    throw new Error(`${where} sha1 is not 40 lowercase hex digits`);
  if (
    typeof date !== "string" ||
    !DATE.test(date) ||
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date
  )
    throw new Error(`${where} date is not a real YYYY-MM-DD date`);
  if (check === undefined) return { profileId, sha1, date };
  if (check !== "hack") throw new Error(`${where} has an unknown check`);
  if (typeof base !== "string" || base === "")
    throw new Error(`${where} has no base profile`);
  return { profileId, sha1, date, check, base };
}

/** Reads the committed ledger. Anything that is not a list of exact entries fails, so a bad hand edit never rates a profile. */
export function parseLedger(text: string): LedgerEntry[] {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("the ledger is not a list");
  return parsed.map((entry, i) => checkEntry(entry, `ledger entry ${i}`));
}

/** Sorted so a recorded run and a hand merge give the same file. */
export function renderLedger(entries: readonly LedgerEntry[]): string {
  const sorted = [...entries].sort((a, b) =>
    `${a.profileId} ${a.date} ${a.sha1}`.localeCompare(
      `${b.profileId} ${b.date} ${b.sha1}`,
    ),
  );
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

function checkFailure(value: unknown, where: string): FailureEntry {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error(`${where} is not an object`);
  const { repo, ...rest } = value as Record<string, unknown>;
  if (typeof repo !== "string") throw new Error(`${where} has no repo`);
  return { ...checkEntry(rest, where), repo };
}

/** Reads the committed failure record with the same strictness as the ledger. */
export function parseFailures(text: string): FailureEntry[] {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed))
    throw new Error("the failure record is not a list");
  return parsed.map((entry, i) => checkFailure(entry, `failure entry ${i}`));
}

/** Sorted, like the ledger, so a recorded run and a hand merge give the same file. */
export function renderFailures(entries: readonly FailureEntry[]): string {
  const sorted = [...entries].sort((a, b) =>
    `${a.profileId} ${a.date} ${a.sha1}`.localeCompare(
      `${b.profileId} ${b.date} ${b.sha1}`,
    ),
  );
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

/** A repeat failure of the same profile and ROM keeps the first entry, so a second identical run gives no diff. */
export function appendFailure(
  entries: readonly FailureEntry[],
  entry: FailureEntry,
): FailureEntry[] {
  const checked = checkFailure(entry, "the new failure");
  const known = entries.some(
    (e) => e.profileId === checked.profileId && e.sha1 === checked.sha1,
  );
  return known ? [...entries] : [...entries, checked];
}

/** A pass for a profile and ROM resolves the failures recorded for that same profile and ROM. */
export function clearFailures(
  entries: readonly FailureEntry[],
  pass: { readonly profileId: string; readonly sha1: string },
): FailureEntry[] {
  return entries.filter(
    (e) => !(e.profileId === pass.profileId && e.sha1 === pass.sha1),
  );
}

/**
 * Amendment 022 item 7: one message per shipped profile, signed or not, whose pret repo has an unresolved failed owner
 * check, naming the profiles that failed. The failure's own profile is blocked too, since it is in the repo.
 */
export function failureProblems(
  profiles: readonly RatedProfile[],
  failures: readonly FailureEntry[],
): string[] {
  const problems: string[] = [];
  for (const profile of profiles) {
    const failed = failures.filter(
      (f) =>
        f.profileId === profile.id ||
        (profile.repo !== "" && f.repo === profile.repo),
    );
    if (failed.length > 0)
      problems.push(
        `${profile.id} is blocked: the owner check failed for ${[
          ...new Set(failed.map((f) => f.profileId)),
        ].join(", ")} and no later pass has cleared it`,
      );
  }
  return problems;
}

/** What `test:local --record` calls after a passing signature check. A repeat check of the same profile and ROM keeps the first entry. */
export function appendLedgerEntry(
  entries: readonly LedgerEntry[],
  entry: LedgerEntry,
): LedgerEntry[] {
  const checked = checkEntry(entry, "the new entry");
  const known = entries.some(
    (e) => e.profileId === checked.profileId && e.sha1 === checked.sha1,
  );
  return known ? [...entries] : [...entries, checked];
}

/**
 * Ledger entries that name a shipped profile but a SHA-1 outside its `identify.sha1`. Such an entry can't
 * make the profile `owner`, so it is a mistake in the ledger or in the profile.
 */
export function ledgerProblems(
  profiles: readonly RatedProfile[],
  ledger: readonly LedgerEntry[],
): string[] {
  const problems: string[] = [];
  for (const entry of ledger) {
    const profile = profiles.find((p) => p.id === entry.profileId);
    if (profile && !profile.sha1.includes(entry.sha1))
      problems.push(
        `ledger entry for ${entry.profileId} has SHA-1 ${entry.sha1}, which the profile's identify.sha1 doesn't list`,
      );
  }
  return problems;
}

/**
 * Amendment 022 item 2. `owner` needs a ledger entry whose SHA-1 the profile lists. `chain` needs another
 * shipped revision from the same pret repo at `owner`. Everything else is `unconfirmed`. Every profile passed
 * in has an intact chain, because the generator fails or holds back a revision whose pret SHA-1 has no
 * No-Intro entry.
 */
export function rateSignatureEvidence(
  profiles: readonly RatedProfile[],
  ledger: readonly LedgerEntry[],
): ReadonlyMap<string, SignatureEvidence> {
  const owned = new Set(
    profiles
      .filter((p) =>
        ledger.some((e) => e.profileId === p.id && p.sha1.includes(e.sha1)),
      )
      .map((p) => p.id),
  );
  const ownedRepos = new Set(
    profiles.filter((p) => owned.has(p.id)).map((p) => p.repo),
  );
  return new Map(
    profiles.map((p): [string, SignatureEvidence] => [
      p.id,
      owned.has(p.id)
        ? "owner"
        : ownedRepos.has(p.repo)
          ? "chain"
          : "unconfirmed",
    ]),
  );
}

/** The release-notes section for amendment 022 item 8: every shipped profile whose level isn't `owner`. */
export function renderEvidenceNotes(
  profiles: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly level: SignatureEvidence;
  }>,
): string {
  const lines = profiles
    .filter((p) => p.level !== "owner")
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) => `- ${p.name} (${p.id}): ${p.level}`);
  return [
    "### Signature evidence",
    "",
    ...(lines.length > 0
      ? [
          "These profiles' signatures were not checked on the owner's retail ROM. `chain` means another revision from the same pret repo was. `unconfirmed` means none was.",
          "",
          ...lines,
        ]
      : ["Every shipped profile's signature was checked on the owner's ROM."]),
    "",
  ].join("\n");
}
