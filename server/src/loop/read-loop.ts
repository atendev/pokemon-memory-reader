import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type {
  Box,
  Boxes,
  ResourceMap,
  StatusResource,
  Topic,
} from "@pokemon-memory-reader/api/schemas";
import {
  DEFAULT_POLL_HZ,
  MAX_POLL_HZ,
  MIN_POLL_HZ,
} from "@pokemon-memory-reader/internal/config";
import {
  RAW_READ_MAX_LENGTH,
  RAW_READ_MIN_LENGTH,
  type RawReadBody,
} from "@pokemon-memory-reader/internal/debug";
import type { InternalErrorCode } from "@pokemon-memory-reader/internal/errors";
import type {
  ManualPicksBody,
  PickBody,
  PickRequest,
} from "@pokemon-memory-reader/internal/manual-picks-route";
import {
  type Platform,
  parseAddress,
} from "@pokemon-memory-reader/internal/memory";
import type { Adapter, ReadOutcome } from "../adapter/types";
import type { Clock } from "../clock";
import type { Bytes } from "../format/bytes";
import type { Regions } from "../format/regions";
import {
  type BoundBoxes,
  type BoundGame,
  type BoundPart,
  bindGame,
} from "../format/registry";
import type { SupportFlags } from "../format/support";
import type { BattleExtras, BattleProbe, ClearTick } from "../format/types";
import {
  candidateRows,
  profilesFor,
  readSignatures,
  type Signatures,
} from "../identify/candidates";
import {
  type AppliedPick,
  type Identification,
  identification,
  type SessionPick,
} from "../identify/identify";
import { baseKey, type PickKey, romKeys } from "../identify/pick-keys";
import { noPickStore, type PickStore } from "../identify/pick-store";
import {
  type GameIdentity,
  gameIdentity,
  sameGame,
} from "../identify/same-game";
import { type Log, withoutRepeats } from "../log";
import type { ProfileRegistry } from "../profile/registry";
import { type Profile, platformOf } from "../profile/schema";
import { referenceData } from "../reference";
import {
  type BattleTick,
  type BattleTrackerState,
  battleTracker,
} from "../resource/battle-tracker";
import { createBoxCorruptionLog } from "../resource/box-corruption";
import { buildStatus, isUsable } from "../resource/status";
import {
  declaresRomTables,
  type GameTables,
  missingRomTables,
  romTablesJob,
} from "../romtables/load";
import { runJob } from "./job";
import {
  type BatchSample,
  type PartSlices,
  PointerCache,
  readBatch,
} from "./plan";
import { createStallTracker, type StallTracker } from "./stall";

/** A trainer-table ROM region that failed to read is not asked for again until this long after. A cached region is never read again in the session. */
const ROM_RETRY_MS = 5000;

/** The 503 codes this server produces (spec §7.2, amendment 020). `not_found` is a 404 and belongs to `box()`. */
export type UnavailableCode =
  | "disconnected"
  | "no_game"
  | "unidentified"
  | "unsupported"
  | "no_data";

export type Snapshot<T extends Topic> =
  | { readonly ok: true; readonly value: ResourceMap[T] }
  | {
      readonly ok: false;
      readonly code: UnavailableCode;
      readonly status: StatusResource;
    };

/** `GET /boxes/:n`: the 503 codes of any resource, then a 404 for an `n` that names no box (amendment 020 §3). */
export type BoxSnapshot =
  | { readonly ok: true; readonly value: Box }
  | {
      readonly ok: false;
      readonly code: UnavailableCode | "not_found";
      readonly status: StatusResource;
    };

/**
 * A resource whose value changed, for the SSE stream (spec §8.6). A topic's first decoded value
 * in a session is always one, and doubles as the on-connect value. `status` events mean
 * `adapter.stalled` flipped. Other `status` changes come from the adapter's state, not from here.
 */
export type ChangeEvent = {
  [T in Topic]: { readonly topic: T; readonly value: ResourceMap[T] };
}[Topic];

/** What the HTTP app sees. The settings actions join this when their ticket lands. */
export interface Resources {
  status(): StatusResource;
  /**
   * Warm: the cached value. Cold: one extra cycle, shared by concurrent callers (spec §8.2).
   * `boxes` has its own rules (spec §8.3): a cache over 1 s old is read again at once, and a read
   * that times out leaves the stale cache.
   */
  get<T extends Topic>(topic: T): Promise<Snapshot<T>>;
  /** One box by its 0-based index, as the raw `:n` of the route. */
  box(n: string): Promise<BoxSnapshot>;
}

/** What the SSE stream reads from the loop (spec §7.3, §8.2). */
export interface StreamSource extends Pick<Resources, "status" | "get"> {
  /** Change events (spec §8.6). Returns the unsubscribe. */
  onChange(listener: (event: ChangeEvent) => void): () => void;
  /**
   * Counts a subscriber as demand for these topics until the returned release runs. `status` needs
   * none. Call it before `get`: a topic that wasn't demanded is cold, so that `get` runs the cold
   * cycle and returns the first decoded value (spec §8.2). The 5 s warm window starts when the last
   * subscriber of a topic leaves.
   */
  retain(topics: readonly Topic[]): () => void;
}

/** The answer to a raw read (`GET /debug/read`, amendment 021 item 11). */
export type RawReadResult =
  | { readonly ok: true; readonly value: RawReadBody }
  | {
      readonly ok: false;
      readonly code: Extract<
        InternalErrorCode,
        "invalid_request" | "not_connected" | "bad_read" | "read_busy"
      >;
      readonly message: string;
    };

/** The answer to a manual pick or forget (amendment 021, item 8). */
export type PickResult =
  | { readonly ok: true; readonly value: PickBody }
  | {
      readonly ok: false;
      readonly code: Extract<
        InternalErrorCode,
        | "no_rom"
        | "expansion_rom"
        | "pick_not_allowed"
        | "unknown_profile"
        | "base_pick_not_allowed"
      >;
      readonly message: string;
    };

export type ForgetResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: Extract<
        InternalErrorCode,
        "no_rom" | "forget_not_allowed"
      >;
      readonly message: string;
    };

/** Bus notation by platform (amendment 013), to tell an address that doesn't parse from one that isn't mapped. */
const BUS_SYNTAX: Readonly<Record<Platform, RegExp>> = {
  gba: /^0x[0-9a-fA-F]{1,8}$/,
  gb: /^[0-9a-fA-F]{2}:[0-9a-fA-F]{4}$/,
};

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

export interface ReadLoopDeps {
  /**
   * The live adapter. The adapter selector (spec §3.3) slots in here and the loop reads
   * whichever adapter it makes live.
   */
  readonly adapter: Adapter;
  readonly registry: ProfileRegistry;
  readonly pollHz: number;
  readonly clock: Clock;
  readonly log: Log;
  /** Turns the identified profile into decoders. Tests swap it for a game with pointer regions. */
  readonly bind?: (profile: Profile, tables?: GameTables) => BoundGame;
  /** The `supported` flag per data format (spec §6.1). Defaults to the committed flags. Ignored when `bind` is given. */
  readonly supported?: SupportFlags;
  /** The saved manual picks. Without it nothing is saved and a pick lasts for the session only. */
  readonly picks?: PickStore;
}

type Decoded = Exclude<Topic, "status">;
/** The topics the main batch reads. `boxes` has its own request (spec §8.3). */
type MainTopic = Exclude<Decoded, "boxes">;

/** One decoder part a cycle reads, and where its decoded value goes. */
interface Part {
  readonly name: string;
  readonly part: BoundPart<unknown>;
  /** False when the decoded value isn't the cycle's final answer yet, so its raw bytes aren't remembered. */
  accept(value: unknown): boolean | undefined;
  /** False forces a decode although the raw bytes match the last tick's. */
  canSkip?(): boolean;
}
const DECODED: readonly MainTopic[] = ["party", "player", "bag", "battle"];

/** A resource is read while it had a GET in the last 5 s (spec §8.2). */
const DEMAND_MS = 5000;
const READ_TIMEOUT_MS = 250;
/** Boxes are read at most this often (`boxesMinIntervalMs`, spec §8.3), and a cache older than this is stale. */
const BOXES_MIN_INTERVAL_MS = 1000;
/** The box request's own timeout. It never counts toward `stalled` (spec §8.3, §8.6). */
const BOX_TIMEOUT_MS = 1000;
/** How long a GET waits for the read it triggered before it falls back to the stale cache (spec §8.3). */
const BOX_GET_WAIT_MS = 2250;
const PICK_LIST_TRIES = 3;

/** An out-of-range integer clamps to 5-60 and anything else falls back to 20, each with a warning (spec §8.1, §9.2). */
export function normalizePollHz(value: unknown, log: Log): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    log.warn(
      `pollHz ${String(value)} is not an integer, using ${DEFAULT_POLL_HZ}`,
    );
    return DEFAULT_POLL_HZ;
  }
  const clamped = Math.min(MAX_POLL_HZ, Math.max(MIN_POLL_HZ, value));
  if (clamped !== value)
    log.warn(`pollHz ${value} is out of range, using ${clamped}`);
  return clamped;
}

export type ReadLoop = Resources &
  StreamSource & {
    /** A live `pollHz` change, clamped like the one at startup. */
    setPollHz(hz: number): void;
    /**
     * One raw read of live memory for `--debug`. It takes the loop's one request slot, so it runs
     * after the tick's batch and before the next tick, and only one can be queued or running.
     */
    rawRead(address: string, length: number): Promise<RawReadResult>;
    /**
     * A manual pick for the ROM loaded now (amendment 021, item 8). The server derives the key. The
     * pick and the re-identification it causes are one change, so no reader sees a half state.
     */
    pick(request: PickRequest): Promise<PickResult>;
    /**
     * The `GET /manual-picks` body: the key a pick would use, the pick that applied, and the profiles
     * that fit an unidentified ROM with their signature results. The signature reads go through the
     * request slot in small requests, so a tick waits for at most one.
     */
    pickList(): Promise<ManualPicksBody>;
    /** Forgets the pick that applied to the ROM loaded now and re-identifies, as one change. */
    forget(): Promise<ForgetResult>;
    close(): Promise<void>;
  };

/** The box resource of one session. Its pointer cache belongs to the box request alone (spec §8.5). */
interface BoxState {
  readonly pointers: PointerCache;
  readonly corruption: ReturnType<typeof createBoxCorruptionLog>;
  value: Boxes | undefined;
  /** Hash of the raw bytes the cached value came from, or `UNREADABLE`. A read with the same hash keeps the value. */
  hash: string | null;
  /** When the last read that gave a result finished. The cache is stale 1 s after it. */
  readAt: number;
  /** When the last read started, whatever it gave. Ticks read again no sooner than 1 s after it. */
  startedAt: number;
  /** The read a stale GET triggered, shared by GETs that arrive while it runs. */
  triggered: Promise<void> | null;
}

/** The hash a value built from a storage block that couldn't be read gets. */
const UNREADABLE = "unreadable";

/** Everything that belongs to one game on one connection. Any game change replaces it whole (spec §7.4). */
interface Session {
  readonly epoch: number;
  readonly usable: boolean;
  /** A pick this ROM has for the session only, from a pick with no key or one the file didn't take. */
  sessionPick: SessionPick | null;
  /** The candidates' signature reads, shared by `GET /manual-picks` calls. The ROM doesn't change under a loaded game, so a complete read stays. */
  signatures: Promise<Signatures> | null;
  identification: Identification | null;
  identifying: Promise<void> | null;
  bound: BoundGame | null;
  /** The loaded ROM tables, null for a profile that declares none. */
  tables: GameTables | null;
  /** The pointer values the main batch last read (spec §8.5). Empty until the first cycle, so that cycle sends two requests. */
  readonly pointers: PointerCache;
  values: { [T in MainTopic]?: ResourceMap[T] };
  /** Hash of the raw bytes each main part last decoded from. Equal bytes skip the decode (spec §8.6). */
  readonly raw: Map<string, string>;
  /** The last value emitted per topic. Only a different decode emits again. */
  readonly emitted: Map<Decoded, unknown>;
  readonly stall: StallTracker;
  boxes: BoxState;
  /** True from the cycle that read the in-battle flag set until one reads it clear, so the frame is read while a battle runs (spec §8.2). */
  battleOn: boolean;
  /** The trainer-table ROM regions read so far, by name (`classNames`, `money`, `trainer:<id>`). The ROM doesn't change under a loaded game. */
  readonly rom: Map<string, Bytes>;
  /** Regions whose read failed, and when each may be tried again. */
  readonly romRetryAt: Map<string, number>;
  demandedAt: Map<Decoded, number>;
  cold: Map<MainTopic, Promise<void>>;
}

const sessionFor = (
  adapter: Adapter,
  log: Log,
  onStall: () => void,
): Session => ({
  epoch: adapter.state.gameEpoch,
  usable: isUsable(adapter.state),
  sessionPick: null,
  signatures: null,
  identification: null,
  identifying: null,
  bound: null,
  tables: null,
  pointers: new PointerCache(),
  values: {},
  raw: new Map(),
  emitted: new Map(),
  stall: createStallTracker(onStall),
  boxes: {
    pointers: new PointerCache(),
    corruption: createBoxCorruptionLog(log),
    value: undefined,
    hash: null,
    readAt: -Infinity,
    startedAt: -Infinity,
    triggered: null,
  },
  battleOn: false,
  rom: new Map(),
  romRetryAt: new Map(),
  demandedAt: new Map(),
  cold: new Map(),
});

/**
 * Owns the one request slot (spec §4.5) and orders identification, the tick cycle and cold
 * reads through it. It detects changes and `stalled` (spec §8.6) and hands change events to
 * `onChange`. SSE demand (spec §8.2) slots in here. Box requests (spec §8.3) run after the main
 * batch, in their own request, and never count toward `stalled`.
 */
export function createReadLoop(deps: ReadLoopDeps): ReadLoop {
  const { adapter, registry, clock } = deps;
  const log = withoutRepeats(deps.log, clock);
  const bind =
    deps.bind ??
    ((profile: Profile, tables?: GameTables) =>
      bindGame(profile, deps.supported, tables));
  const picks = deps.picks ?? noPickStore;
  const intervalFor = (hz: number) =>
    Math.max(1000 / normalizePollHz(hz, log), adapter.limits.minIntervalMs);
  let intervalMs = intervalFor(deps.pollHz);

  const listeners = new Set<(event: ChangeEvent) => void>();
  const emit = (event: ChangeEvent): void => {
    for (const listener of listeners) {
      try {
        listener(event);
      } catch (error) {
        log.error("change listener threw", { error });
      }
    }
  };
  const newSession = (): Session => {
    const made: Session = sessionFor(adapter, log, () => {
      if (made === session) announceStatus();
    });
    return made;
  };

  /** The status last announced. A status event goes out only when `status()` differs from it (spec §7.3). */
  let announced: StatusResource | null = null;
  function announceStatus(): void {
    const now = status();
    if (announced !== null && isDeepStrictEqual(announced, now)) return;
    announced = now;
    emit({ topic: "status", value: now });
  }

  /** Subscribers per topic. It belongs to the loop, not the session, so a game change keeps the demand (spec §8.2). */
  const retained = new Map<Decoded, number>();

  /**
   * The battle tracker's state and the game it belongs to. It outlives a session, so a reconnect
   * to the same game keeps `battleId` and `lastBattle`, and only another game resets them (spec §7.8).
   */
  let tracked: { game: GameIdentity | null; battle: BattleTrackerState } = {
    game: null,
    battle: battleTracker.initial(),
  };

  let session = newSession();
  let slot: Promise<unknown> = Promise.resolve();
  let cancelTick: (() => void) | null = null;
  let closed = false;

  /** One request at a time: each task starts when the one before it has settled. */
  function exclusive<T>(task: () => Promise<T>): Promise<T> {
    const next = slot.then(task);
    slot = next.catch(() => {});
    return next;
  }

  const read = (ranges: Parameters<Adapter["read"]>[0]): Promise<ReadOutcome> =>
    adapter.read(ranges, READ_TIMEOUT_MS);
  const readBox = (
    ranges: Parameters<Adapter["read"]>[0],
  ): Promise<ReadOutcome> => adapter.read(ranges, BOX_TIMEOUT_MS);

  /** Feeds a batch's outcome to the stall check. A failed read that didn't time out (a bridge error) counts as neither (spec §8.6). */
  function note(
    current: Session,
    startedAt: number,
    kind: ReadOutcome["kind"],
  ): void {
    const now = clock.monotonic();
    if (kind === "data") current.stall.good(now);
    else if (kind === "timeout") current.stall.timeout(startedAt, now);
    else current.stall.failed(startedAt, now);
  }

  /** Caches a decoded value. It is emitted only when it differs from the last one emitted (spec §8.6). */
  function publish<T extends MainTopic>(
    current: Session,
    topic: T,
    value: ResourceMap[T],
  ): void {
    current.values[topic] = value as never;
    if (
      current.emitted.has(topic) &&
      isDeepStrictEqual(current.emitted.get(topic), value)
    )
      return;
    current.emitted.set(topic, value);
    emit({ topic, value } as ChangeEvent);
  }

  /** Runs identification for one session's game, with the saved picks and the session's own. */
  function findIdentity(
    current: Session,
    game: NonNullable<Adapter["state"]["game"]>,
    sessionPick: SessionPick | null = current.sessionPick,
  ): Promise<Identification | null> {
    return runJob(
      identification(game, registry, {
        store: picks,
        session: sessionPick,
        log,
      }),
      notedRead(current),
    );
  }

  /** A read for identification and ROM tables, counted by the stall check. */
  const notedRead =
    (current: Session) =>
    async (ranges: Parameters<Adapter["read"]>[0]): Promise<ReadOutcome> => {
      const started = clock.monotonic();
      const outcome = await read(ranges);
      note(current, started, outcome.kind);
      return outcome;
    };

  /**
   * Loads the identified profile's ROM tables, then makes the identification the session's, so
   * the state stays `no_game` until they have loaded or failed (spec §5.4). False when a read
   * timed out or `stale` says the game changed, and nothing changed.
   */
  async function adopt(
    current: Session,
    game: NonNullable<Adapter["state"]["game"]>,
    found: Identification,
    stale: () => boolean,
  ): Promise<boolean> {
    if (found.kind !== "identified") {
      current.identification = found;
      current.tables = null;
      current.bound = null;
      return true;
    }
    const { profile } = found;
    let tables: GameTables | null = null;
    let bound: BoundGame;
    try {
      const reference = referenceData(profile.dataFormat, profile.language);
      if (reference && declaresRomTables(profile)) {
        tables =
          game.domains.rom === undefined
            ? missingRomTables(profile, reference)
            : await runJob(
                romTablesJob(profile, reference, log),
                notedRead(current),
              );
        if (tables === null || stale()) return false;
      }
      bound = bind(profile, tables ?? undefined);
    } catch (error) {
      // A profile can be a user's own file. The ROM stays unidentified, so the ticks don't retry it.
      log.error(`profile ${profile.id} could not be loaded`, { error });
      current.identification = {
        kind: "unidentified",
        reason: "no_match",
        header: found.header,
      };
      return true;
    }
    current.identification = found;
    current.tables = tables;
    current.bound = bound;
    const identity = gameIdentity(game, profile, found.header);
    tracked = {
      game: identity,
      battle:
        tracked.game !== null && sameGame(tracked.game, identity)
          ? { ...tracked.battle, failingSince: null }
          : battleTracker.initial(),
    };
    return true;
  }

  function identify(current: Session): Promise<void> {
    const game = adapter.state.game;
    if (current.identification !== null || !current.usable || game === null)
      return Promise.resolve();
    current.identifying ??= exclusive(async () => {
      if (current !== session) return;
      const found = await findIdentity(current, game);
      if (current !== session || found === null) return;
      if (!(await adopt(current, game, found, () => current !== session)))
        return;
      announceStatus();
      // `adopt` gave up on the profile and has logged why.
      if (current.identification?.kind !== found.kind) return;
      if (found.kind === "unidentified")
        log.info(`ROM not identified (${found.reason})`);
      else if (found.match === "exact" && found.signature === "mismatch")
        log.error(
          `profile ${found.profile.id} matched this ROM by hash but its signature does not: the profile's signature is wrong`,
        );
    })
      .catch((error) => log.error("identification failed", { error }))
      .finally(() => {
        current.identifying = null;
      });
    return current.identifying;
  }

  /**
   * The ROM regions the frame's trainers need that the session hasn't read, read in one request
   * and kept. A failed read is left out and tried again after `ROM_RETRY_MS`, so the frame still
   * shows with those fields null (spec §7.8).
   */
  async function readTrainerRom(
    current: Session,
    platform: Platform,
    wanted: Regions,
  ): Promise<void> {
    const now = clock.monotonic();
    const missing = Object.entries(wanted).filter(
      ([name]) =>
        !current.rom.has(name) && now >= (current.romRetryAt.get(name) ?? 0),
    );
    if (missing.length === 0) return;
    const parts = missing.map(
      ([name, region]): Regions => ({ [name]: region }),
    );
    const result = await runJob(
      readBatch(parts, {
        mergeGap: adapter.limits.mergeGap,
        platform,
        pointers: current.pointers,
      }),
      read,
    );
    if (current !== session) return;
    parts.forEach((part, index) => {
      const name = missing[index]?.[0] ?? "";
      const sliced =
        result.kind === "sample" ? result.sample.slices(part) : null;
      const bytes = sliced?.ok ? sliced.slices[name] : undefined;
      // A short read is a failed one: a decoder slices these at their declared size.
      if (bytes && bytes.length === missing[index]?.[1].length)
        current.rom.set(name, bytes);
      else current.romRetryAt.set(name, now + ROM_RETRY_MS);
    });
  }

  /** The ROM regions' bytes the session holds for this frame, by name. */
  const romFor = (current: Session, wanted: Regions): Record<string, Bytes> =>
    Object.fromEntries(
      Object.keys(wanted).flatMap((name) => {
        const bytes = current.rom.get(name);
        return bytes ? [[name, bytes]] : [];
      }),
    );

  /**
   * Feeds one battle read to the tracker. A valid frame first gets its trainer fields from the
   * ROM tables. True when the flag read set but the frame wasn't read, so the frame is read at once.
   */
  async function feedBattle(
    current: Session,
    read: BattleProbe,
    platform: Platform,
    extras: BattleExtras | null,
  ): Promise<boolean> {
    if (read.flag === "set" && !("frame" in read)) {
      current.battleOn = true;
      return true;
    }
    current.battleOn = read.flag === "set";
    let tick = read as BattleTick;
    const trainers = current.bound?.battle?.trainers;
    if (tick.flag === "set" && tick.frame.ok && trainers) {
      const wanted = trainers.rom(tick.frame.value);
      await readTrainerRom(current, platform, wanted);
      if (current !== session) return false;
      // The bytes aren't remembered while a region is missing, so an unchanged frame comes back here to retry it.
      if (Object.keys(wanted).some((name) => !current.rom.has(name)))
        current.raw.delete("battle");
      tick = {
        flag: "set",
        frame: {
          ok: true,
          value: trainers.fill(
            tick.frame.value,
            romFor(current, wanted),
            extras,
          ),
        },
      };
    }
    const step = battleTracker.step(tracked.battle, tick, clock.now());
    tracked.battle = step.state;
    for (const warning of step.warnings) log.warn(warning);
    // A failing read holds the last value, which a session that has none yet takes from the tracker.
    const value =
      step.value ??
      (current.values.battle === undefined
        ? (step.state.active ?? {
            active: false as const,
            lastBattle: step.state.lastBattle,
          })
        : null);
    if (value !== null) publish(current, "battle", value);
    return false;
  }

  /** One batched read for these parts, each decoded value handed to its `accept`. */
  async function readParts(
    current: Session,
    platform: Platform,
    parts: readonly Part[],
  ): Promise<void> {
    const started = clock.monotonic();
    const result = await runJob(
      readBatch(
        parts.map(({ part }) => part.regions),
        {
          mergeGap: adapter.limits.mergeGap,
          platform,
          pointers: current.pointers,
        },
      ),
      read,
    );
    note(
      current,
      started,
      result.kind === "sample" ? "data" : result.outcome.kind,
    );
    // A timeout or a failed read keeps the last value and emits nothing (spec §8.6).
    if (current !== session || result.kind !== "sample") return;
    for (const { name, part, accept, canSkip } of parts) {
      const sliced = result.sample.slices(part.regions);
      if (!sliced.ok) {
        log.debug(`${name} skipped this cycle: ${sliced.reason}`);
        continue;
      }
      // Stage one: bytes equal to the last tick's decode to the same value, so skip the decode.
      const key = hashOf(sliced.slices);
      if (current.raw.get(name) === key && (canSkip?.() ?? true)) continue;
      try {
        const decoded = part.decode(sliced.slices);
        if (!decoded.ok) {
          log.debug(`${name} did not decode: ${decoded.reason}`);
          continue;
        }
        if (accept(decoded.value) !== false) current.raw.set(name, key);
      } catch (error) {
        log.error(`${name} decoder threw, which is a layout bug`, { error });
      }
    }
  }

  /**
   * One batched read for these topics and the in-battle flag, decoded into the session's values.
   * The flag is read every cycle with the outcome beside it. While it is set the cycle reads the
   * whole frame, and a flag that reads set after a clear read gets its frame in a second request
   * straight away, so a battle shows within the tick (spec §8.2, §8.6).
   */
  function cycle(
    current: Session,
    topics: readonly MainTopic[],
    cold = false,
  ): Promise<void> {
    return exclusive(async () => {
      const bound = current.bound;
      if (current !== session || bound === null) return;
      const game = adapter.state.game;
      if (game === null || game.platform === "other") return;
      const parts: Part[] = topics.flatMap((topic) => {
        const part =
          topic === "party" || topic === "player" || topic === "bag"
            ? bound[topic]
            : undefined;
        return part
          ? [
              {
                name: topic,
                part,
                accept: (value: unknown) => {
                  publish(current, topic, value as never);
                  return true;
                },
              },
            ]
          : [];
      });
      const battle = bound.battle;
      const platform = game.platform;
      // A cold read knows no pointer, so it sends the pointer words first (spec §8.5).
      if (cold) current.pointers.clear();
      let frameNeeded = false;
      let tick: BattleProbe | null = null;
      let extras: BattleExtras | null = null;
      let result: ClearTick | null = null;
      /** A clear tick takes its outcome from the format's own result read, where it has one. */
      const settled = (read: BattleProbe): BattleProbe =>
        read.flag === "clear" ? (result ?? read) : read;
      /** The battle read and, beside a frame, the RAM its trainer fields need. The extras are read in the same batch and their failure never fails the frame. */
      const battleParts = (frame: boolean): Part[] =>
        battle
          ? [
              {
                name: "battle",
                part: frame ? battle.frame : battle.probe,
                accept: (value) => {
                  tick = value as BattleProbe;
                  // A flag that reads set without its frame isn't final, so its bytes aren't remembered.
                  return !(tick.flag === "set" && !("frame" in tick));
                },
                // While the frame fails validation, every tick runs the tracker, which times the warning (spec §8.6).
                canSkip: () => tracked.battle.failingSince === null,
              },
              ...(battle.result
                ? [
                    {
                      name: "battle result",
                      part: battle.result,
                      accept: (value: unknown) => {
                        result = value as ClearTick;
                        return true;
                      },
                      // Never skipped: the cycle that reads the flag clear needs it.
                      canSkip: () => false,
                    },
                  ]
                : []),
              ...(frame && battle.trainers
                ? [
                    {
                      name: "battle extras",
                      part: battle.trainers.extras,
                      accept: (value: unknown) => {
                        extras = value as BattleExtras;
                        return true;
                      },
                      // Never skipped: a frame that changed needs these bytes again to fill its trainers.
                      canSkip: () => false,
                    },
                  ]
                : []),
            ]
          : [];
      parts.push(...battleParts(current.battleOn));
      if (parts.length === 0) return;
      await readParts(current, platform, parts);
      if (battle && tick !== null) {
        frameNeeded = await feedBattle(
          current,
          settled(tick),
          platform,
          extras,
        );
      }
      if (battle && frameNeeded && current === session) {
        tick = null;
        extras = null;
        result = null;
        await readParts(current, platform, battleParts(true));
        if (tick !== null)
          await feedBattle(current, settled(tick), platform, extras);
      }
    }).catch((error) => log.error("read cycle failed", { error }));
  }

  const isDemanded = (current: Session, topic: Decoded): boolean =>
    retained.has(topic) ||
    clock.monotonic() - (current.demandedAt.get(topic) ?? -Infinity) <=
      DEMAND_MS;

  const demanded = (current: Session): MainTopic[] =>
    DECODED.filter((topic) => isDemanded(current, topic));

  /** Raw bytes of every region read, so a block that didn't change isn't decoded again (spec §7.9). */
  const hashOf = (slices: Readonly<Record<string, Bytes>>): string => {
    const hash = createHash("sha1");
    for (const name of Object.keys(slices).sort()) {
      hash.update(name).update(slices[name]?.raw() ?? new Uint8Array());
    }
    return hash.digest("hex");
  };

  /**
   * One box request, after the main batch and in its own call with its own timeout (spec §8.3).
   * A tick read is skipped when the last one started under a second ago. A forced read, which a
   * stale GET triggers, is skipped when a read finished while it waited for the slot and the cache
   * is fresh again. A timeout or a failed read keeps the cache and never counts toward `stalled`.
   */
  function readBoxes(current: Session, forced: boolean): Promise<void> {
    return exclusive(async () => {
      const bound = current.bound?.boxes;
      const game = adapter.state.game;
      if (current !== session || bound === undefined) return;
      if (game === null || game.platform === "other") return;
      const state = current.boxes;
      const now = clock.monotonic();
      // A forced read waits out the interval too, so a read that failed fast (a moved pointer)
      // isn't retried by every GET inside the second (spec §8.3).
      if (
        now - state.startedAt < BOXES_MIN_INTERVAL_MS ||
        (forced && isFresh(state))
      )
        return;
      state.startedAt = now;
      const result = await runJob(
        readBatch([bound.regions], {
          mergeGap: adapter.limits.mergeGap,
          platform: game.platform,
          pointers: state.pointers,
        }),
        readBox,
      );
      if (current !== session || result.kind !== "sample") return;
      const sliced = sliceBoxes(result.sample, bound);
      if (!sliced.ok) {
        // The pointer moved under the read, or it never read: the bytes are stale, so try again next time.
        if (
          sliced.reason === "pointer_moved" ||
          sliced.reason === "pointer_unread"
        )
          return;
        // The storage block itself couldn't be read, so every box is unreadable (spec §7.9).
        log.debug(`boxes unreadable: ${sliced.reason}`);
        keepBoxes(current, UNREADABLE, bound.unreadable());
        return;
      }
      const hash = hashOf(sliced.slices);
      if (hash === state.hash) {
        state.readAt = clock.monotonic();
        return;
      }
      try {
        const decoded = bound.decode(sliced.slices);
        if (decoded.ok) keepBoxes(current, hash, decoded.value);
        else log.debug(`boxes did not decode: ${decoded.reason}`);
      } catch (error) {
        log.error("boxes decoder threw, which is a layout bug", { error });
      }
    }).catch((error) => log.error("box read failed", { error }));
  }

  /** The box slices, without the optional regions that failed to read. */
  function sliceBoxes(
    sample: BatchSample,
    { regions, optional = [] }: BoundBoxes,
  ): PartSlices {
    const required = Object.fromEntries(
      Object.entries(regions).filter(([name]) => !optional.includes(name)),
    );
    const sliced = sample.slices(required);
    if (!sliced.ok) return sliced;
    for (const name of optional) {
      const region = regions[name];
      if (region === undefined) continue;
      const one = sample.slices({ [name]: region });
      if (one.ok) Object.assign(sliced.slices, one.slices);
    }
    return sliced;
  }

  const isFresh = (state: BoxState): boolean =>
    state.value !== undefined &&
    clock.monotonic() - state.readAt <= BOXES_MIN_INTERVAL_MS;

  /** Caches a box value whose bytes changed. */
  function keepBoxes(current: Session, hash: string, value: Boxes): void {
    const state = current.boxes;
    state.readAt = clock.monotonic();
    if (hash === state.hash) return;
    state.hash = hash;
    // Stage two: different bytes can still decode to the value already served (spec §8.6).
    if (state.value !== undefined && isDeepStrictEqual(state.value, value))
      return;
    state.value = value;
    state.corruption.report(value);
    emit({ topic: "boxes", value });
  }

  /**
   * The cached boxes, read again first when the cache is over 1 s old. The wait is bounded, and
   * a read that doesn't finish in time leaves the stale cache, or nothing on a first read.
   */
  async function freshBoxes(current: Session): Promise<Boxes | undefined> {
    const state = current.boxes;
    current.demandedAt.set("boxes", clock.monotonic());
    if (!isFresh(state)) {
      state.triggered ??= readBoxes(current, true).finally(() => {
        state.triggered = null;
      });
      const run = state.triggered;
      await new Promise<void>((resolve) => {
        const cancel = clock.setTimeout(resolve, BOX_GET_WAIT_MS);
        void run.then(() => {
          cancel();
          resolve();
        });
      });
    }
    return state.value;
  }

  async function work(): Promise<void> {
    const current = session;
    if (!current.usable) return;
    if (current.identification === null) return identify(current);
    const topics = demanded(current);
    // The in-battle flag is read every tick, whether or not anything is demanded (spec §8.2).
    if (topics.length > 0 || current.bound?.battle)
      await cycle(current, topics);
    // The main batch is decoded before the box request starts (spec §8.3).
    if (current.bound?.boxes && isDemanded(current, "boxes"))
      await readBoxes(current, false);
  }

  function tick(): void {
    if (closed) return;
    const started = clock.monotonic();
    void work()
      .catch((error) => log.error("tick failed", { error }))
      .finally(() => {
        if (closed) return;
        // A cycle that overruns skips the missed ticks and never queues (spec §8.1).
        const wait = Math.max(0, intervalMs - (clock.monotonic() - started));
        cancelTick = clock.setTimeout(tick, wait);
      });
  }

  const stopListening = adapter.subscribe((state) => {
    if (
      state.gameEpoch !== session.epoch ||
      isUsable(state) !== session.usable
    ) {
      session = newSession();
      void identify(session);
    }
    announceStatus();
  });
  void identify(session);
  tick();

  const status = (): StatusResource =>
    buildStatus({
      adapterId: adapter.id,
      adapter: adapter.state,
      identification: session.identification,
      tables: session.tables?.sources ?? null,
      stalled: session.stall.stalled,
    });
  announced = status();

  function retain(topics: readonly Topic[]): () => void {
    const wanted = [
      ...new Set(
        topics.filter((topic): topic is Decoded => topic !== "status"),
      ),
    ];
    for (const topic of wanted) {
      // A cached value from before the demand lapsed is stale, so the subscriber's `get` reads it cold (spec §8.2).
      if (topic !== "boxes" && !isDemanded(session, topic)) {
        delete session.values[topic];
        session.raw.delete(topic);
      }
      retained.set(topic, (retained.get(topic) ?? 0) + 1);
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      for (const topic of wanted) {
        const left = (retained.get(topic) ?? 1) - 1;
        if (left > 0) {
          retained.set(topic, left);
          continue;
        }
        retained.delete(topic);
        // The warm window runs from the last subscriber's leaving (spec §8.2).
        session.demandedAt.set(topic, clock.monotonic());
      }
    };
  }

  /** The first 503 that applies, checked in the order of amendment 020 §3, without `no_data`. */
  function unavailable(
    current: Session,
    topic: Decoded,
  ): UnavailableCode | null {
    if (!current.usable) return "disconnected";
    if (adapter.state.game === null || current.identification === null)
      return "no_game";
    if (current.identification.kind === "unidentified") return "unidentified";
    if (current.bound?.supported === false) return "unsupported";
    if (current.bound?.[topic] === undefined) return "unsupported";
    return null;
  }

  async function get<T extends Topic>(topic: T): Promise<Snapshot<T>> {
    if (topic === "status") return { ok: true, value: status() } as Snapshot<T>;
    const wanted = topic as Decoded;
    const current = session;
    const code = unavailable(current, wanted);
    const refuse = (why: UnavailableCode): Snapshot<T> => ({
      ok: false,
      code: why,
      status: status(),
    });
    if (code !== null) return refuse(code);
    if (wanted === "boxes") {
      const value = await freshBoxes(current);
      if (current !== session)
        return refuse(unavailable(session, wanted) ?? "no_data");
      return value === undefined
        ? refuse("no_data")
        : ({ ok: true, value } as Snapshot<T>);
    }

    const warm = isDemanded(current, wanted);
    current.demandedAt.set(wanted, clock.monotonic());
    // The flag read keeps `battle` current, so only a missing value needs a cold cycle.
    if (
      (!warm && wanted !== "battle") ||
      current.values[wanted] === undefined
    ) {
      // A cold GET runs one extra cycle at once, shared by GETs that arrive together (spec §8.2).
      let run = current.cold.get(wanted);
      if (run === undefined) {
        delete current.values[wanted];
        current.raw.delete(wanted);
        run = cycle(current, [wanted], true).finally(() => {
          current.cold.delete(wanted);
        });
        current.cold.set(wanted, run);
      }
      await run;
    }
    if (current !== session)
      return refuse(unavailable(session, wanted) ?? "no_data");
    const value = current.values[wanted];
    if (value === undefined) return refuse("no_data");
    return { ok: true, value } as Snapshot<T>;
  }

  /** `:n` is checked after the state codes and before any read, so a bad `n` never starts one (amendment 020 §3). */
  async function box(n: string): Promise<BoxSnapshot> {
    const current = session;
    const refuse = (code: UnavailableCode | "not_found"): BoxSnapshot => ({
      ok: false,
      code,
      status: status(),
    });
    const code = unavailable(current, "boxes");
    if (code !== null) return refuse(code);
    const index = /^(0|[1-9]\d*)$/.test(n) ? Number(n) : -1;
    if (index < 0 || index >= (current.bound?.boxes?.count ?? 0))
      return refuse("not_found");
    const value = await freshBoxes(current);
    if (current !== session)
      return refuse(unavailable(session, "boxes") ?? "no_data");
    const found = value?.boxes[index];
    return found === undefined ? refuse("no_data") : { ok: true, value: found };
  }

  let rawBusy = false;

  async function rawRead(
    address: string,
    length: number,
  ): Promise<RawReadResult> {
    const fail = (
      code: Extract<RawReadResult, { ok: false }>["code"],
      message: string,
    ): RawReadResult => ({ ok: false, code, message });
    const game = adapter.state.game;
    if (!session.usable || game === null || game.platform === "other")
      return fail(
        "not_connected",
        "No emulator is connected with a game loaded.",
      );
    if (!BUS_SYNTAX[game.platform].test(address))
      return fail(
        "invalid_request",
        game.platform === "gba"
          ? "address must look like 0x02024284."
          : "address must look like 01:D163.",
      );
    const parsed = parseAddress(game.platform, address);
    if (!parsed.ok) return fail("bad_read", parsed.error);
    if (
      length < RAW_READ_MIN_LENGTH ||
      length > RAW_READ_MAX_LENGTH ||
      !Number.isInteger(length)
    )
      return fail(
        "bad_read",
        `length must be ${RAW_READ_MIN_LENGTH} to ${RAW_READ_MAX_LENGTH}.`,
      );
    if (rawBusy) return fail("read_busy", "Another raw read is still running.");
    rawBusy = true;
    const { domain, offset } = parsed.value;
    try {
      const outcome = await exclusive(() => read([{ domain, offset, length }]));
      if (outcome.kind === "timeout")
        return fail("not_connected", "The emulator didn't answer in time.");
      if (outcome.kind === "failed")
        return fail(
          outcome.reason === "disconnected" || outcome.reason === "no_game"
            ? "not_connected"
            : "bad_read",
          `The read failed (${outcome.reason}).`,
        );
      const bytes = outcome.slices[0];
      if (bytes === null || bytes === undefined)
        return fail(
          "bad_read",
          "That range is outside the memory the game exposes.",
        );
      return {
        ok: true,
        value: { address, domain, offset, length, hex: toHex(bytes) },
      };
    } catch (error) {
      log.error("raw read failed", { error });
      return fail("not_connected", "The read failed.");
    } finally {
      rawBusy = false;
    }
  }

  /**
   * Identifies again with `sessionPick` and replaces the session whole, so the pick and the
   * re-identification are one change: a reader sees the old state, then the new one, and `status`
   * is announced once. False when the game changed underneath.
   */
  async function reidentify(sessionPick: SessionPick | null): Promise<boolean> {
    const old = session;
    const game = adapter.state.game;
    if (game === null || !old.usable) return false;
    // One slot task: the ROM table reads never overlap a tick, and no tick runs before the swap.
    return exclusive(async () => {
      if (old !== session) return false;
      const found = await findIdentity(old, game, sessionPick);
      if (old !== session || found === null) return false;
      const fresh = newSession();
      fresh.sessionPick = sessionPick;
      await adopt(fresh, game, found, () => old !== session);
      if (old !== session) return false;
      // A table read that timed out leaves `fresh` unidentified, and the next tick identifies it with the pick.
      session = fresh;
      announceStatus();
      return true;
    });
  }

  /** The keys the ROM loaded now is saved under, from the signals the emulator and the header give. */
  function keysOfLoaded(current: Session): readonly PickKey[] {
    const game = adapter.state.game;
    return game === null
      ? []
      : romKeys(game, current.identification?.header ?? null);
  }

  const isExpansion = (found: Identification | null): boolean =>
    found?.kind === "unidentified" && found.reason === "expansion";

  async function pick({ profileId, scope }: PickRequest): Promise<PickResult> {
    const current = session;
    const game = adapter.state.game;
    const found = current.identification;
    const fail = (
      code: Extract<PickResult, { ok: false }>["code"],
      message: string,
    ): PickResult => ({ ok: false, code, message });
    if (!current.usable || game === null || game.platform === "other")
      return fail("no_rom", "No ROM is loaded.");
    if (isExpansion(found))
      return fail("expansion_rom", "An expansion ROM can't take a pick.");
    if (found === null)
      return fail("pick_not_allowed", "The ROM is still being identified.");
    const manualNow = found.kind === "identified" && found.match === "manual";
    if (found.kind === "identified" && !manualNow)
      return fail(
        "pick_not_allowed",
        "This ROM already matched a profile, and a pick can't override that.",
      );
    const profile = registry.get(profileId);
    if (!profile || platformOf[profile.dataFormat] !== game.platform)
      return fail("unknown_profile", "No loaded profile fits this ROM.");
    if (scope === "base" && !(found.eligible ?? []).includes(profile))
      return fail(
        "base_pick_not_allowed",
        "A base-game pick needs a hash, a matching header and a passing signature.",
      );

    const applied: AppliedPick | undefined =
      found.kind === "identified" ? found.pick : undefined;
    // Before the first await, so a ROM change during a write can't move the pick to another ROM.
    const keys =
      scope === "base" ? [baseKey(profileId)] : keysOfLoaded(current);
    const saved = keys.length > 0 && (await picks.save(keys, profileId));
    // A changed pick replaces the one that applied, so the old entry can't win the lookup. A ROM
    // pick already wins over a base one, which other ROMs of that base game still need. The old
    // entry goes only once the new one is saved.
    const replaced =
      applied && !(applied.scope === "base" && scope === "rom")
        ? applied.keys.filter((key) => !keys.includes(key))
        : [];
    if (saved && replaced.length > 0) await picks.forget(replaced);
    const sessionPick = saved ? null : { profileId, scope };
    if (!saved && current !== session)
      return fail("no_rom", "The game changed before the pick applied.");
    if (!(await reidentify(sessionPick)))
      return fail("no_rom", "The game changed before the pick applied.");
    return {
      ok: true,
      value: {
        key: keys[0] ?? null,
        scope,
        profileId,
        saved,
        reason: saved ? null : keys.length === 0 ? "no_key" : "write_failed",
      },
    };
  }

  /** The game can change while the signatures are read, and a bad bridge can change it without end. */
  async function pickList(tries = PICK_LIST_TRIES): Promise<ManualPicksBody> {
    const current = session;
    const game = adapter.state.game;
    const found = current.identification;
    const empty: ManualPicksBody = {
      romKey: null,
      current: null,
      candidates: [],
    };
    if (
      !current.usable ||
      game === null ||
      game.platform === "other" ||
      found === null
    )
      return empty;
    const romKey = keysOfLoaded(current)[0] ?? null;
    const applied = found.kind === "identified" ? found.pick : undefined;
    const key = applied?.keys[0];
    const manual = found.kind === "identified" && found.match === "manual";
    const body = (
      candidates: ManualPicksBody["candidates"],
    ): ManualPicksBody => ({
      romKey,
      current:
        manual && applied && key !== undefined
          ? { key, scope: applied.scope, profileId: found.profile.id }
          : null,
      candidates,
    });
    if ((found.kind === "identified" && !manual) || isExpansion(found))
      return body([]);

    const profiles = profilesFor(registry, game);
    const run =
      current.signatures ??
      readSignatures(profiles, game, (ranges) => exclusive(() => read(ranges)));
    current.signatures = run;
    const signatures = await run.catch((error: unknown) => {
      if (current.signatures === run) current.signatures = null;
      throw error;
    });
    // A read that gave nothing is tried again by the next call.
    if (!signatures.complete && current.signatures === run)
      current.signatures = null;
    if (current !== session) return tries > 1 ? pickList(tries - 1) : empty;
    return body(
      candidateRows(profiles, game, found.header, registry, signatures.results),
    );
  }

  async function forget(): Promise<ForgetResult> {
    const current = session;
    const found = current.identification;
    if (!current.usable || adapter.state.game === null)
      return { ok: false, code: "no_rom", message: "No ROM is loaded." };
    if (found?.kind !== "identified" || found.match !== "manual")
      return {
        ok: false,
        code: "forget_not_allowed",
        message: "This ROM has no manual pick to forget.",
      };
    if (found.pick) await picks.forget(found.pick.keys);
    if (!(await reidentify(null)))
      return {
        ok: false,
        code: "no_rom",
        message: "The game changed before the pick was forgotten.",
      };
    return { ok: true };
  }

  return {
    status,
    get,
    box,
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    retain,
    rawRead,
    pick,
    pickList: () => pickList(),
    forget,
    /** Takes effect from the next tick (spec §9.4). */
    setPollHz(hz) {
      intervalMs = intervalFor(hz);
    },
    async close() {
      closed = true;
      listeners.clear();
      cancelTick?.();
      stopListening();
      await slot;
    },
  };
}
