/**
 * Checks on a golden's `verified` list that need the golden's own resources (spec §12.2, §12.5).
 * Each check is a separate small function, so a later rule (a sequence golden naming the tick a
 * field was checked on) adds its own function beside these.
 */

/** A path into a golden's `resources`, written the way `diffValues` writes it: `party.pokemon[0].level`. */
const STEP = /([^.[\]]+)|\[(\d+)\]/g;

const WELL_FORMED = /^[^.[\]]+(\.[^.[\]]+|\[\d+\])*$/;

export type Resolved =
  | { readonly found: true; readonly value: unknown }
  | { readonly found: false };

/** Follows a `verified` path through the resources. `found` is false when a key or index isn't there. */
export function resolvePath(root: unknown, path: string): Resolved {
  if (!WELL_FORMED.test(path)) return { found: false };
  let value: unknown = root;
  for (const [, key, index] of path.matchAll(STEP)) {
    if (index !== undefined) {
      if (!Array.isArray(value) || Number(index) >= value.length)
        return { found: false };
      value = value[Number(index)];
    } else if (
      key !== undefined &&
      typeof value === "object" &&
      value !== null &&
      !Array.isArray(value) &&
      Object.hasOwn(value, key)
    ) {
      value = (value as Record<string, unknown>)[key];
    } else {
      return { found: false };
    }
  }
  return { found: true, value };
}

/** A field a fixture can't verify because it comes from a ROM table, and the table it needs. */
export interface RomField {
  /** A path where `[*]` stands for any index. */
  readonly path: string;
  readonly from: string;
}

const TRAINER_FIELDS = ["classId", "className", "name", "prizeMoney", "items"];
const TRAINER_TABLES = "the trainer, class name and money tables, spec §7.8";

/**
 * The fields whose value comes from a ROM table. A fixture holds no ROM bytes, so replay decodes
 * each as null, the golden records that null, and nobody can confirm it against a game. Add a field
 * here when a decoder starts reading a ROM table for it.
 */
export const ROM_FIELDS: readonly RomField[] = [
  ...[
    "battle.player.partner",
    "battle.opponent.trainers[*]",
    "battle.lastBattle.trainers[*]",
  ].flatMap((base) =>
    TRAINER_FIELDS.map((field) => ({
      path: `${base}.${field}`,
      from: TRAINER_TABLES,
    })),
  ),
];

const escapeRegex = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const romMatcher = (field: RomField): RegExp =>
  new RegExp(
    `^${field.path.split("[*]").map(escapeRegex).join("\\[\\d+\\]")}$`,
  );

const MATCHERS = ROM_FIELDS.map((field) => ({
  field,
  matcher: romMatcher(field),
}));

/** The ROM table a `verified` path depends on, or null when it doesn't. */
export function romSource(path: string): string | null {
  return MATCHERS.find(({ matcher }) => matcher.test(path))?.field.from ?? null;
}

/** One message per `verified` path that depends on a ROM table. */
export function romDependentProblems(
  verified: readonly string[],
  resources: unknown,
): string[] {
  return verified.flatMap((path) => {
    const from = romSource(path);
    if (from === null) return [];
    const at = resolvePath(resources, path);
    const shows = !at.found
      ? "isn't in the golden"
      : at.value === null
        ? "is null in the golden"
        : "has a value in the golden";
    return [
      `the verified list names ${path}, which comes from a ROM table (${from}) and ${shows}. A fixture holds no ROM, so it can't be verified`,
    ];
  });
}

/** One message per `verified` path that points at nothing in the golden's resources. */
export function unresolvedProblems(
  verified: readonly string[],
  resources: unknown,
): string[] {
  return verified
    .filter((path) => romSource(path) === null)
    .filter((path) => !resolvePath(resources, path).found)
    .map(
      (path) =>
        `the verified list names ${path}, which isn't in the golden's resources`,
    );
}

/** Every problem with a golden's `verified` list, in the order the checks run. */
export function verifiedProblems(
  verified: readonly string[],
  resources: unknown,
): string[] {
  return [
    ...romDependentProblems(verified, resources),
    ...unresolvedProblems(verified, resources),
  ];
}
