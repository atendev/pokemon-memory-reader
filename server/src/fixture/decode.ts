import { SliceAdapter } from "../adapter/memory";
import { type BoundPart, bindGame } from "../format/registry";
import type { BattleProbe, ClearTick } from "../format/types";
import { runJob } from "../loop/job";
import { PointerCache, readBatch } from "../loop/plan";
import { builtinProfiles } from "../profile/builtin";
import { loadProfiles } from "../profile/registry";
import { type Profile, platformOf } from "../profile/schema";
import { type BattleTick, battleTracker } from "../resource/battle-tracker";
import type { FixtureFile } from "./file";
import { type ReplayFrames, replayFrames, type SequenceFile } from "./sequence";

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

/** The time the battle tracker sees between two frames of a sequence, in ms. Fixed so a replay never depends on the clock. */
export const FRAME_MS = 1000;

type BattleState = ReturnType<typeof battleTracker.initial>;

/**
 * Decodes what `adapter` serves right now into the resources the API would serve from one read.
 * `battle` carries the tracker's state from the frame before, and `now` is the frame's time.
 */
async function decodeNow(
  adapter: SliceAdapter,
  profile: Profile,
  battle: BattleState,
  now: number,
): Promise<DecodedFixture & { readonly battle: BattleState }> {
  const bound = bindGame(profile, EVERY_FORMAT);
  const resources: Record<string, unknown> = {};
  const skipped: string[] = [];

  async function decode<T>(
    topic: string,
    part: BoundPart<T>,
  ): Promise<T | null> {
    const cycle = await runJob(
      readBatch([part.regions], {
        mergeGap: adapter.limits.mergeGap,
        platform: platformOf[profile.dataFormat],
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

  let next = battle;
  if (bound.battle) {
    // As the read loop does: the probe first, and the frame only when the flag reads set. A capture taken outside a battle may predate a region the frame reads.
    const probed = await decode<BattleProbe>("battle", bound.battle.probe);
    const tick =
      probed?.flag === "set"
        ? await decode<BattleTick>("battle", bound.battle.frame)
        : probed;
    // A fixture older than the result read has no bytes for it, and its outcome stays `unknown`.
    const result =
      tick?.flag === "clear" &&
      bound.battle.result &&
      Object.values(bound.battle.result.regions).every(
        (r) =>
          r.kind === "static" && adapter.records({ ...r.at, length: r.length }),
      )
        ? await decode<ClearTick>("battle result", bound.battle.result)
        : null;
    if (tick?.flag === "set" && !tick.frame.ok)
      skipped.push(`battle: ${tick.frame.reason}`);
    else if (tick) {
      const stepped = battleTracker.step(battle, result ?? tick, now);
      next = stepped.state;
      if (stepped.value !== null) resources.battle = stepped.value;
    }
  }

  return { resources, skipped, battle: next };
}

const profileFor = (id: string): Profile => {
  const profile = fixtureProfiles().get(id);
  if (!profile) throw new Error(`no built-in profile ${id}`);
  return profile;
};

/**
 * Decodes a fixture's recorded memory into the resources the API would serve from a first read.
 * A fixture holds no ROM, so the fields that come from ROM tables are null (spec §12.2). Support
 * flags are ignored, since fixtures are what turn them on.
 */
export async function decodeFixture(
  fixture: FixtureFile,
): Promise<DecodedFixture> {
  const profile = profileFor(fixture.profileId);
  const { resources, skipped } = await decodeNow(
    new SliceAdapter(fixture),
    profile,
    battleTracker.initial(),
    0,
  );
  return { resources, skipped };
}

/**
 * Decodes every frame of a sequence in order, advancing the adapter between ticks the way a replay
 * test does. The battle tracker's state carries from one frame to the next, so a battle that began
 * in frame 1 is still the same battle in frame 2. A frame set a test helper built decodes the same way.
 */
export async function decodeSequence(
  sequence: SequenceFile | ReplayFrames,
  profileId?: string,
): Promise<DecodedFixture[]> {
  const frames = "states" in sequence ? sequence : replayFrames(sequence);
  const id =
    profileId ?? ("profileId" in sequence ? sequence.profileId : undefined);
  if (id === undefined) throw new Error("decodeSequence needs a profile ID");
  const profile = profileFor(id);
  const adapter = new SliceAdapter(frames);
  const out: DecodedFixture[] = [];
  let battle = battleTracker.initial();
  for (let i = 0; i < adapter.frameCount; i++) {
    if (i > 0) adapter.advance();
    const decoded = await decodeNow(adapter, profile, battle, i * FRAME_MS);
    battle = decoded.battle;
    out.push({ resources: decoded.resources, skipped: decoded.skipped });
  }
  return out;
}
