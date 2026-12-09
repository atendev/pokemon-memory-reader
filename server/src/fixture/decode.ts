import { SliceAdapter } from "../adapter/memory";
import { type BoundPart, bindGame } from "../format/registry";
import type { BattleProbe } from "../format/types";
import { runJob } from "../loop/job";
import { PointerCache, readBatch } from "../loop/plan";
import { builtinProfiles } from "../profile/builtin";
import { loadProfiles } from "../profile/registry";
import { platformOf } from "../profile/schema";
import { type BattleTick, battleTracker } from "../resource/battle-tracker";
import type { FixtureFile } from "./file";

/** The built-in profiles. Fixtures are only taken for, and replayed against, these. */
export const fixtureProfiles = () =>
  loadProfiles({ builtin: builtinProfiles, user: [] }).registry;

const EVERY_FORMAT = { gen1: true, gen2: true, gen3: true, cfru: true };

export interface DecodedFixture {
  /** Keyed by topic, as a golden holds them. */
  readonly resources: Readonly<Record<string, unknown>>;
  /** One line per resource that gave no value, with why. */
  readonly skipped: readonly string[];
}

/**
 * Decodes a fixture's recorded memory into the resources the API would serve from a first read.
 * A fixture holds no ROM, so the fields that come from ROM tables are null (spec §12.2). Support
 * flags are ignored, since fixtures are what turn them on.
 */
export async function decodeFixture(
  fixture: FixtureFile,
): Promise<DecodedFixture> {
  const profile = fixtureProfiles().get(fixture.profileId);
  if (!profile) throw new Error(`no built-in profile ${fixture.profileId}`);
  const bound = bindGame(profile, EVERY_FORMAT);
  const adapter = new SliceAdapter(fixture);
  const resources: Record<string, unknown> = {};
  const skipped: string[] = [];

  async function decode<T>(
    topic: string,
    part: BoundPart<T>,
  ): Promise<T | null> {
    const cycle = await runJob(
      readBatch([part.regions], {
        mergeGap: adapter.limits.mergeGap,
        platform:
          platformOf[(profile as NonNullable<typeof profile>).dataFormat],
        pointers: new PointerCache(),
      }),
      (ranges) => adapter.read(ranges),
    );
    if (cycle.kind !== "sample") {
      skipped.push(`${topic}: ${cycle.outcome.kind}`);
      return null;
    }
    const sliced = cycle.sample.slices(part.regions);
    const decoded = sliced.ok ? part.decode(sliced.slices) : sliced;
    if (!decoded.ok) {
      skipped.push(`${topic}: ${decoded.reason}`);
      return null;
    }
    return (decoded as { value: T }).value;
  }

  for (const topic of ["party", "player", "bag", "boxes"] as const) {
    const part: BoundPart<unknown> | undefined = bound[topic];
    if (!part) continue;
    const value = await decode(topic, part);
    if (value !== null) resources[topic] = value;
  }

  if (bound.battle) {
    const read: BattleProbe | BattleTick | null = await decode(
      "battle",
      bound.battle.frame,
    );
    const tick = read as BattleTick | null;
    if (tick?.flag === "set" && !tick.frame.ok)
      skipped.push(`battle: ${tick.frame.reason}`);
    else if (tick) {
      const { value } = battleTracker.step(battleTracker.initial(), tick, 0);
      if (value !== null) resources.battle = value;
    }
  }

  return { resources, skipped };
}
