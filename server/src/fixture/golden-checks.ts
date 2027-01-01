/**
 * Checks on a golden's `verified` list that need the golden's own resources (spec §12.2, §12.5).
 * Each check is a separate small function. A sequence golden runs the same checks over
 * `{ frames: [...resources] }`, so its paths start with `frames[n]` and every rule is written once
 * (ticket 130). The guard and `fixture:approve` both call these.
 */
import type { Profile } from "../profile/schema";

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

/** Where a golden holds a party struct or a box record. */
const STORED_MONS = [
  "party.pokemon[*]",
  "boxes.boxes[*].slots[*]",
  "battle.opponent.party[*]",
  "battle.lastBattle.opponentParty[*]",
];
/** Where it holds a battler, whose ability, types and level come from battle memory (spec §5.6). */
const BATTLERS = ["battle.player.active[*]", "battle.opponent.active[*]"];
const on = (mons: readonly string[], ...fields: string[]) =>
  mons.flatMap((mon) => fields.map((field) => `${mon}.${field}`));
const onMons = (...fields: string[]) =>
  on([...STORED_MONS, ...BATTLERS], ...fields);
/** Only a box record stores no level, so only there does it come from the ROM tables. */
const BOX_LEVEL = "boxes.boxes[*].slots[*].level";

/** The golden paths each hack ROM table feeds (spec §5.5, §5.6, amendment 016 §4). */
const HACK_PATHS = {
  species: onMons("species.name"),
  moves: onMons("moves[*].name"),
  items: [
    ...onMons("heldItem.name", "ball.name"),
    "bag.pockets[*].items[*].item.name",
  ],
  abilities: onMons("ability.name"),
  locations: [...onMons("met.location.name"), "player.location.section.name"],
  info: [
    ...on(STORED_MONS, "ability", "types"),
    ...onMons("gender"),
    BOX_LEVEL,
  ],
  dex: onMons("species.dex"),
  exp: [BOX_LEVEL],
  moveData: onMons("moves[*].type", "moves[*].maxPp"),
} as const;

/** For a hack profile, the fields of every table it declares in ROM. */
export function hackRomFieldsFor(
  profile: Profile | undefined,
): readonly RomField[] {
  if (!profile) return [];
  const tables: Record<string, unknown> = {
    ...profile.nameTables,
    ...profile.speciesData,
    moveData: profile.moveData,
  };
  return Object.entries(HACK_PATHS).flatMap(([key, paths]) =>
    typeof tables[key] === "object" && tables[key] !== null
      ? paths.map((path) => ({ path, from: `the ${key} ROM table` }))
      : [],
  );
}

/** Every field a fixture for this profile can't verify. */
export function romFieldsFor(
  profile: Profile | undefined,
): readonly RomField[] {
  return [...ROM_FIELDS, ...hackRomFieldsFor(profile)];
}

type Step = string | number;

/** A pattern step is a key, an index, or `*` for any index. */
const stepsOf = (path: string): Array<Step | "*"> =>
  [...path.matchAll(/([^.[\]]+)|\[(\d+|\*)\]/g)].map(([, key, index]) =>
    key !== undefined ? key : index === "*" ? "*" : Number(index),
  );

const stepMatches = (pattern: Step | "*", step: Step) =>
  pattern === "*" ? typeof step === "number" : pattern === step;

/** A rule's path as steps, ready to match. */
export interface CompiledRules {
  readonly rules: ReadonlyArray<{
    readonly field: RomField;
    readonly steps: ReadonlyArray<Step | "*">;
  }>;
}

/** `prefix` puts every rule under a path, for a sequence golden (`frames[*]`). */
export const compileRules = (
  rules: readonly RomField[],
  prefix = "",
): CompiledRules => ({
  rules: rules.map((field) => ({
    field,
    steps: stepsOf(prefix === "" ? field.path : `${prefix}.${field.path}`),
  })),
});

/** The rules for a plain golden's resources. */
export const PLAIN_ROM_RULES = compileRules(ROM_FIELDS);
/** The same rules for a sequence golden, where each frame's resources sit under `frames[n]`. */
export const SEQUENCE_ROM_RULES = compileRules(ROM_FIELDS, "frames[*]");

/** Lets `fixture:approve` and the guard test a path against any rule set. */
export const ruleSource = (
  path: string,
  compiled: CompiledRules = PLAIN_ROM_RULES,
): string | null => {
  if (!WELL_FORMED.test(path)) return null;
  const steps = stepsOf(path) as Step[];
  return (
    compiled.rules.find(
      ({ steps: field }) =>
        field.length <= steps.length &&
        field.every((pattern, i) => stepMatches(pattern, steps[i] as Step)),
    )?.field.from ?? null
  );
};

/** The ROM table a `verified` path depends on, or null. A path under a ROM field counts too. */
export const romSource = ruleSource;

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
  compiled: CompiledRules = PLAIN_ROM_RULES,
): Array<{ path: string; from: string }> {
  if (!WELL_FORMED.test(path)) return [];
  const above = stepsOf(path) as Step[];
  const root = resolvePath(resources, path);
  if (!root.found) return [];
  return compiled.rules.flatMap(({ field, steps }) =>
    steps.length > above.length &&
    above.every((step, i) => stepMatches(steps[i] as Step | "*", step))
      ? expand(root.value, steps.slice(above.length), path).map((at) => ({
          path: at,
          from: field.from,
        }))
      : [],
  );
}

/**
 * A hack reads names and move data from its ROM, so a path such as `party.pokemon[0].moves` has
 * some parts a fixture holds and some it can't. This gives the parts it holds, for `fixture:approve`
 * to record and the guard to ask for. Any other path comes back as it is, and naming a ROM field
 * outright is still refused.
 */
export function narrowToFixture(
  path: string,
  resources: unknown,
  hackFields: readonly RomField[],
  prefix = "",
): string[] {
  const hack = compileRules(hackFields, prefix);
  const narrow = (at: string): string[] => {
    if (ruleSource(at, hack) !== null) return [];
    if (coveredRomFields(at, resources, hack).length === 0) return [at];
    const found = resolvePath(resources, at);
    const value = found.found ? (found.value as object) : {};
    return Object.keys(value).flatMap((key) =>
      narrow(Array.isArray(value) ? `${at}[${key}]` : `${at}.${key}`),
    );
  };
  return ruleSource(path, hack) !== null ? [path] : narrow(path);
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
  compiled: CompiledRules = PLAIN_ROM_RULES,
): string[] {
  return verified.flatMap((path) => {
    const from = ruleSource(path, compiled);
    if (from !== null) return [romMessage(path, path, from, resources)];
    return coveredRomFields(path, resources, compiled).map((covered) =>
      romMessage(path, covered.path, covered.from, resources),
    );
  });
}

/** One message per `verified` path that points at nothing in the golden's resources. */
export function unresolvedProblems(
  verified: readonly string[],
  resources: unknown,
  compiled: CompiledRules = PLAIN_ROM_RULES,
): string[] {
  return verified
    .filter((path) => ruleSource(path, compiled) === null)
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
  fields: readonly RomField[] = ROM_FIELDS,
): string[] {
  const rules = compileRules(fields);
  return [
    ...romDependentProblems(verified, resources, rules),
    ...unresolvedProblems(verified, resources, rules),
  ];
}

/** What a sequence golden's paths resolve against: one `resources` per frame, under `frames`. */
export const sequenceRoot = (
  frames: ReadonlyArray<{ readonly resources: unknown }>,
): { frames: unknown[] } => ({ frames: frames.map((f) => f.resources) });

/**
 * `verifiedProblems` for a sequence golden. Paths start with a frame index, as in
 * `frames[2].battle.active`, and the same ROM fields are off limits in every frame.
 */
export function sequenceVerifiedProblems(
  verified: readonly string[],
  frames: ReadonlyArray<{ readonly resources: unknown }>,
  fields: readonly RomField[] = ROM_FIELDS,
): string[] {
  const root = sequenceRoot(frames);
  const rules = compileRules(fields, "frames[*]");
  return [
    ...romDependentProblems(verified, root, rules),
    ...unresolvedProblems(verified, root, rules),
  ];
}

const ot = (base: string) =>
  ["name", "id", "secretId"].map((field) => `${base}.ot.${field}`);

/**
 * The fields `--anonymize` rewrites (Gen 3, spec §12.4). A fixture captured with it holds a made-up
 * value there, so the owner can't check it against the game and it can't be verified.
 */
export const ANONYMIZED_FIELDS: readonly RomField[] = [
  "player.name",
  "player.trainerId",
  "player.secretId",
  ...ot("party.pokemon[*]"),
  ...ot("boxes.boxes[*].slots[*]"),
  ...ot("battle.opponent.party[*]"),
  ...ot("battle.lastBattle.opponentParty[*]"),
].map((path) => ({ path, from: "the anonymizer" }));

export const PLAIN_ANONYMIZED_RULES = compileRules(ANONYMIZED_FIELDS);
export const SEQUENCE_ANONYMIZED_RULES = compileRules(
  ANONYMIZED_FIELDS,
  "frames[*]",
);

const anonymizedMessage = (named: string, at: string): string => {
  const via = named === at ? named : `${named}, which covers ${at}`;
  return `the verified list names ${via}, which the anonymizer rewrote, so it holds a made-up value that can't be checked against the game`;
};

/** One message per verified path that names, sits under or covers a field the anonymizer rewrote. */
export function anonymizedProblems(
  verified: readonly string[],
  resources: unknown,
  compiled: CompiledRules = PLAIN_ANONYMIZED_RULES,
): string[] {
  return verified.flatMap((path) => {
    if (ruleSource(path, compiled) !== null)
      return [anonymizedMessage(path, path)];
    return coveredRomFields(path, resources, compiled).map((covered) =>
      anonymizedMessage(path, covered.path),
    );
  });
}
