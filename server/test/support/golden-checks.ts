/**
 * Checks on a golden's `verified` list that need the golden's own resources (spec §12.2, §12.5).
 * Each check is a separate small function, so a later rule (a sequence golden naming the tick a
 * field was checked on) adds its own function beside these.
 */

/** A path into a golden's `resources`, written the way `diffValues` writes it: `party.pokemon[0].level`. */
const STEP = /([^.[\]]+)|\[(\d+)\]/g;

/** Keys are identifiers (letters, digits, `_`, `-`), joined by `.`, with `[n]` for an index. */
const WELL_FORMED = /^[\w-]+(\.[\w-]+|\[\d+\])*$/;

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

type Step = string | number;

/** A pattern step is a key, an index, or `*` for any index. */
const stepsOf = (path: string): Array<Step | "*"> =>
  [...path.matchAll(/([^.[\]]+)|\[(\d+|\*)\]/g)].map(([, key, index]) =>
    key !== undefined ? key : index === "*" ? "*" : Number(index),
  );

const stepMatches = (pattern: Step | "*", step: Step) =>
  pattern === "*" ? typeof step === "number" : pattern === step;

const FIELD_STEPS = ROM_FIELDS.map((field) => ({
  field,
  steps: stepsOf(field.path),
}));

/** The ROM table a `verified` path depends on, or null. A path under a ROM field counts too. */
export function romSource(path: string): string | null {
  if (!WELL_FORMED.test(path)) return null;
  const steps = stepsOf(path) as Step[];
  return (
    FIELD_STEPS.find(
      ({ steps: field }) =>
        field.length <= steps.length &&
        field.every((pattern, i) => stepMatches(pattern, steps[i] as Step)),
    )?.field.from ?? null
  );
}

const expand = (
  value: unknown,
  steps: ReadonlyArray<Step | "*">,
  at: string,
): string[] => {
  const [step, ...rest] = steps;
  if (step === undefined) return [at];
  if (step === "*")
    return Array.isArray(value)
      ? value.flatMap((item, i) => expand(item, rest, `${at}[${i}]`))
      : [];
  if (
    typeof step === "string" &&
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.hasOwn(value, step)
  )
    return expand(
      (value as Record<string, unknown>)[step],
      rest,
      `${at}.${step}`,
    );
  return [];
};

/**
 * A `verified` path above a ROM field (`battle`, `battle.opponent.trainers[0]`) verifies the field
 * too. This lists the ROM fields it covers that are in the golden, with the table each needs.
 */
export function coveredRomFields(
  path: string,
  resources: unknown,
): Array<{ path: string; from: string }> {
  if (!WELL_FORMED.test(path)) return [];
  const above = stepsOf(path) as Step[];
  const root = resolvePath(resources, path);
  if (!root.found) return [];
  return FIELD_STEPS.flatMap(({ field, steps }) =>
    steps.length > above.length &&
    above.every((step, i) => stepMatches(steps[i] as Step | "*", step))
      ? expand(root.value, steps.slice(above.length), path).map((at) => ({
          path: at,
          from: field.from,
        }))
      : [],
  );
}

const romMessage = (
  named: string,
  at: string,
  from: string,
  resources: unknown,
): string => {
  const found = resolvePath(resources, at);
  const shows = !found.found
    ? "isn't in the golden"
    : found.value === null
      ? "is null in the golden"
      : "has a value in the golden";
  const via = named === at ? named : `${named}, which covers ${at}`;
  return `the verified list names ${via}, which comes from a ROM table (${from}) and ${shows}. A fixture holds no ROM, so it can't be verified`;
};

/** One message per ROM-dependent field the `verified` list names or covers. */
export function romDependentProblems(
  verified: readonly string[],
  resources: unknown,
): string[] {
  return verified.flatMap((path) => {
    const from = romSource(path);
    if (from !== null) return [romMessage(path, path, from, resources)];
    return coveredRomFields(path, resources).map((covered) =>
      romMessage(path, covered.path, covered.from, resources),
    );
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
