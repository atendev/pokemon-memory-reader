import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Party, Player } from "@pokemon-memory-reader/api/schemas";
import { DOMAINS, type Domain } from "@pokemon-memory-reader/internal/memory";
import { createBridgeAdapter } from "../adapter/bridge/adapter";
import { createRetroArchAdapter } from "../adapter/retroarch/adapter";
import { createSelector } from "../adapter/selector";
import type { Adapter, AdapterId, Endpoint } from "../adapter/types";
import { systemClock } from "../clock";
import { identification } from "../identify/identify";
import { silentLog } from "../log";
import { runJob } from "../loop/job";
import { type Profile, platformOf } from "../profile/schema";
import { isUsable } from "../resource/status";
import { APP_VERSION } from "../version";
import {
  type AnonymizableFormat,
  anonymize,
  canAnonymize,
  recoverGen3Key,
} from "./anonymize";
import { captureMemory } from "./capture";
import { decodeFixture, decodeSequence, fixtureProfiles } from "./decode";
import { dumpAdapter } from "./dump";
import {
  buildFixture,
  type FixtureFile,
  SEQUENCE_MAX_BYTES,
  serializeFixture,
} from "./file";
import {
  appendFrame,
  type FrameState,
  frameStates,
  layoutDifference,
  loadSequence,
  type SequenceFile,
  sequenceBytes,
  serializeSequence,
  startSequence,
} from "./sequence";

export const CAPTURE_USAGE = `Usage: bun run fixture:capture <profile-id> <state-slug> [options]

  --description <text>       what the game shows right now
  --anonymize                replace the player name, OT names and trainer IDs
  --append                   add a frame to <state-slug>.sequence.json (creates frame 0 when there is none)
  --from-dump <domain>=<file>  read flat memory dumps instead of an emulator (repeatable)`;

export interface CaptureDeps {
  /** Holds one folder per profile. */
  readonly outDir: string;
  readonly print: (line: string) => void;
  readonly endpoints: Readonly<Record<"mgba" | "retroarch", Endpoint>>;
  readonly pin: AdapterId | "auto";
  readonly connectTimeoutMs?: number;
}

class UsageError extends Error {}

/** A capture the tool declines to write. Nothing is written when it throws. */
class Refusal extends Error {}

interface Request {
  readonly profile: Profile;
  readonly slug: string;
  readonly description: string;
  /** The format to anonymize as, or null when `--anonymize` wasn't given. */
  readonly anonymize: AnonymizableFormat | null;
  readonly append: boolean;
  /** Whether `--description` was given, since an appended frame has its own default. */
  readonly described: boolean;
  readonly dumps: ReadonlyMap<Domain, string>;
}

function parse(argv: readonly string[]): Request {
  let parsed: ReturnType<typeof parseCli>;
  try {
    parsed = parseCli(argv);
  } catch (error) {
    throw new UsageError((error as Error).message);
  }
  const { values, positionals } = parsed;
  const [profileId, slug, ...rest] = positionals;
  if (!profileId || !slug || rest.length > 0)
    throw new UsageError("Give a profile ID and a state slug.");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
    throw new UsageError(`The slug ${slug} isn't kebab-case.`);
  const registry = fixtureProfiles();
  const profile = registry.get(profileId);
  if (!profile)
    throw new UsageError(
      `No profile ${profileId}. Profiles: ${registry
        .all()
        .map((p) => p.id)
        .join(", ")}`,
    );
  let anonymizeAs: AnonymizableFormat | null = null;
  if (values.anonymize) {
    if (!canAnonymize(profile.dataFormat))
      throw new UsageError("--anonymize only knows Gen 1, 2 and 3.");
    anonymizeAs = profile.dataFormat;
  }
  const dumps = new Map<Domain, string>();
  for (const entry of values["from-dump"] ?? []) {
    const [domain, ...rest] = entry.split("=");
    const path = rest.join("=");
    if (!isRamDomain(domain) || path === "")
      throw new UsageError(
        `--from-dump takes <domain>=<file> for a RAM domain, not ${entry}`,
      );
    dumps.set(domain, path);
  }
  return {
    profile,
    slug,
    description: values.description ?? slug.replaceAll("-", " "),
    anonymize: anonymizeAs,
    append: values.append ?? false,
    described: values.description !== undefined,
    dumps,
  };
}

const parseCli = (argv: readonly string[]) =>
  parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      description: { type: "string" },
      anonymize: { type: "boolean" },
      append: { type: "boolean" },
      "from-dump": { type: "string", multiple: true },
    },
  });

const isRamDomain = (name: string | undefined): name is Domain =>
  name !== "rom" && (DOMAINS as readonly string[]).includes(name ?? "");

interface Source {
  readonly adapter: Adapter;
  readonly adapterName: string;
  readonly emulator: FixtureFile["emulator"];
  close(): Promise<void>;
}

async function dumpSource({ profile, dumps }: Request): Promise<Source> {
  const loaded = new Map<Domain, Uint8Array>();
  for (const [domain, path] of dumps)
    loaded.set(domain, await Bun.file(path).bytes());
  return {
    adapter: dumpAdapter(platformOf[profile.dataFormat], loaded),
    adapterName: "dump",
    emulator: { name: "dump", version: null },
    close: async () => {},
  };
}

/** Connects the way the app does and checks that the loaded ROM is the profile asked for. */
async function liveSource(
  { profile }: Request,
  deps: CaptureDeps,
): Promise<Source> {
  const adapterDeps = { clock: systemClock, log: silentLog };
  const selector = createSelector({
    create: (id) =>
      id === "mgba"
        ? createBridgeAdapter("mgba", deps.endpoints.mgba, adapterDeps)
        : id === "retroarch"
          ? createRetroArchAdapter(deps.endpoints.retroarch, adapterDeps)
          : null,
    endpoint: (id) => deps.endpoints[id === "retroarch" ? "retroarch" : "mgba"],
    pin: deps.pin,
    ...adapterDeps,
  });
  try {
    const { adapter } = selector;
    const ready = () => isUsable(adapter.state) && adapter.state.game !== null;
    await new Promise<void>((resolve, reject) => {
      if (ready()) return resolve();
      const timer = setTimeout(() => {
        stop();
        reject(
          new Error(
            adapter.state.problem === "busy"
              ? "The bridge is busy with another client. Close Pokemon Memory Reader and try again."
              : adapter.state.problem
                ? `The emulator bridge can't be used: ${adapter.state.problem}.`
                : "No emulator with a loaded game answered. Load the ROM and the bridge script, then try again.",
          ),
        );
      }, deps.connectTimeoutMs ?? 15_000);
      const stop = adapter.subscribe(() => {
        if (!ready()) return;
        clearTimeout(timer);
        stop();
        resolve();
      });
    });

    const game = adapter.state.game;
    if (!game) throw new Error("The game closed before the capture.");
    const found = await runJob(
      identification(game, fixtureProfiles()),
      (ranges) => adapter.read(ranges, 2000),
    );
    if (found?.kind !== "identified")
      throw new Error("The loaded ROM isn't one the program knows.");
    if (found.profile.id !== profile.id)
      throw new Error(
        `The loaded ROM is ${found.profile.id}, not ${profile.id}.`,
      );
    return {
      adapter,
      adapterName: adapter.id,
      emulator: adapter.state.bridge?.emulator ?? {
        name: "RetroArch",
        version: null,
      },
      close: () => selector.close(),
    };
  } catch (error) {
    await selector.close();
    throw error;
  }
}

/** The facts to hold up against the game's screens before promoting the draft. */
function summary(resources: Readonly<Record<string, unknown>>): string[] {
  const lines: string[] = [];
  const player = resources.player as Player | undefined;
  if (player)
    lines.push(
      `Player: ${player.name}, ID ${player.trainerId}, money ${player.money}, badges ${player.badges.filter((b) => b.obtained).length}`,
    );
  const party = resources.party as Party | undefined;
  if (party) {
    lines.push(`Party (${party.pokemon.length}):`);
    party.pokemon.forEach((mon, i) => {
      if (!mon) {
        lines.push(`  ${i + 1}. unreadable`);
        return;
      }
      const moves = mon.moves.flatMap((m) => (m ? [m.name ?? `#${m.id}`] : []));
      lines.push(
        `  ${i + 1}. ${mon.nickname ?? "(egg)"} (${mon.species.name ?? `#${mon.species.id}`}) Lv ${mon.level}, HP ${mon.hp}/${mon.maxHp}, ${moves.join(", ")}`,
      );
    });
  }
  return lines;
}

async function capture(request: Request, deps: CaptureDeps): Promise<void> {
  const { profile, slug } = request;
  const source =
    request.dumps.size > 0
      ? await dumpSource(request)
      : await liveSource(request, deps);
  let fixture: FixtureFile;
  try {
    const memory = await captureMemory(source.adapter, profile);
    if (request.anonymize) anonymize(request.anonymize, memory);
    fixture = buildFixture(
      {
        profileId: profile.id,
        dataFormat: profile.dataFormat,
        emulator: source.emulator,
        adapter: source.adapterName,
        captureToolVersion: APP_VERSION,
        captureDate: new Date().toISOString(),
        anonymized: request.anonymize !== null,
        description: request.description,
      },
      memory.regions,
    );
  } finally {
    await source.close();
  }

  // Decoded from the fixture itself, after anonymizing, so the draft is what a test will replay.
  const { resources, skipped } = await decodeFixture(fixture);
  const dir = join(deps.outDir, profile.id);
  await mkdir(dir, { recursive: true });
  const fixturePath = join(dir, `${slug}.fixture.json`);
  const draftPath = join(dir, `${slug}.expected.draft.json`);
  await Bun.write(fixturePath, serializeFixture(fixture));
  await Bun.write(
    draftPath,
    `${JSON.stringify({ resources, verified: [] }, null, 2)}\n`,
  );

  for (const line of summary(resources)) deps.print(line);
  for (const line of skipped) deps.print(`Not decoded: ${line}`);
  deps.print(`Wrote ${fixturePath}`);
  deps.print(`Wrote ${draftPath}`);
  deps.print(
    `Check the draft against the game. If it's right, the owner promotes it with: bun run fixture:approve ${profile.id} ${slug} --verified <path,...>`,
  );
  if (await Bun.file(join(dir, `${slug}.expected.json`)).exists())
    deps.print(
      `Note: ${slug}.expected.json already exists and was left as it is.`,
    );
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

/** `--append`: adds a frame to `<slug>.sequence.json`, or starts the file with frame 0 (ticket 130). */
async function appendCapture(
  request: Request,
  deps: CaptureDeps,
): Promise<void> {
  const { profile, slug } = request;
  const dir = join(deps.outDir, profile.id);
  const sequencePath = join(dir, `${slug}.sequence.json`);
  const draftPath = join(dir, `${slug}.sequence.expected.draft.json`);
  const approvedPath = join(dir, `${slug}.sequence.expected.json`);

  if (await Bun.file(approvedPath).exists())
    throw new Refusal(
      `${slug}.sequence.expected.json is approved, and a new frame changes the sequence it checked. Nothing was written. The owner removes the approved golden first.`,
    );
  const existing: SequenceFile | null = (await Bun.file(sequencePath).exists())
    ? await loadSequence(sequencePath)
    : null;
  if (existing && existing.profileId !== profile.id)
    throw new Refusal(
      `${slug}.sequence.json is for ${existing.profileId}, not ${profile.id}. Nothing was written.`,
    );
  if (existing && existing.anonymized !== (request.anonymize !== null))
    throw new Refusal(
      `${slug}.sequence.json was captured ${existing.anonymized ? "with" : "without"} --anonymize, and this capture is ${request.anonymize ? "with" : "without"} it. Every frame of a sequence is treated alike. Nothing was written.`,
    );

  const source =
    request.dumps.size > 0
      ? await dumpSource(request)
      : await liveSource(request, deps);
  let regions: FrameState;
  let meta: Omit<SequenceFile, "frames">;
  try {
    const memory = await captureMemory(source.adapter, profile);
    if (request.anonymize) {
      const previous = existing ? frameStates(existing).at(-1) : undefined;
      anonymize(
        request.anonymize,
        memory,
        request.anonymize === "gen3" && previous
          ? recoverGen3Key(memory, previous)
          : undefined,
      );
    }
    regions = memory.regions;
    meta = {
      profileId: profile.id,
      dataFormat: profile.dataFormat,
      emulator: source.emulator,
      adapter: source.adapterName,
      captureToolVersion: APP_VERSION,
      captureDate: new Date().toISOString(),
      anonymized: request.anonymize !== null,
      description: request.description,
    };
  } finally {
    await source.close();
  }

  const frameNo = existing ? existing.frames.length : 0;
  const description = request.described
    ? request.description
    : frameNo === 0
      ? request.description
      : `frame ${frameNo}`;
  let sequence: SequenceFile;
  if (existing) {
    const first = frameStates(existing)[0] as FrameState;
    const difference = layoutDifference(first, regions);
    if (difference !== null)
      throw new Refusal(
        `The profile's declared regions differ from frame 0's: ${difference}. A sequence never adds a region, so start a new slug. Nothing was written.`,
      );
    sequence = appendFrame(existing, description, regions);
  } else {
    sequence = startSequence(meta, description, regions);
  }

  const size = sequenceBytes(sequence);
  if (size > SEQUENCE_MAX_BYTES)
    throw new Refusal(
      `This frame would make ${slug}.sequence.json ${kb(size)}, over the ${kb(SEQUENCE_MAX_BYTES)} cap (spec §12.1). Start a new slug for the next part. Nothing was written.`,
    );

  const decoded = await decodeSequence(sequence);
  await mkdir(dir, { recursive: true });
  await Bun.write(sequencePath, serializeSequence(sequence));
  await Bun.write(
    draftPath,
    `${JSON.stringify({ frames: decoded.map((d) => ({ resources: d.resources })), verified: [] }, null, 2)}\n`,
  );

  const last = decoded.at(-1);
  for (const line of summary(last?.resources ?? {})) deps.print(line);
  for (const line of last?.skipped ?? []) deps.print(`Not decoded: ${line}`);
  const patches = sequence.frames.at(-1)?.patches?.length;
  deps.print(
    frameNo === 0
      ? `Started the sequence with frame 0 (${description}).`
      : `Added frame ${frameNo} (${description}) with ${patches} patch${patches === 1 ? "" : "es"}.`,
  );
  deps.print(
    `Wrote ${sequencePath} (${kb(size)} of ${kb(SEQUENCE_MAX_BYTES)})`,
  );
  deps.print(`Wrote ${draftPath}`);
  deps.print(
    `Check every frame of the draft against the game. The owner promotes it with: bun run fixture:approve ${profile.id} ${slug} --verified <path,...>`,
  );
}

/** `bun run fixture:capture` (spec §12.4). Returns the exit code: 0 written, 1 failed, 2 bad arguments. */
export async function runCapture(
  argv: readonly string[],
  deps: CaptureDeps,
): Promise<number> {
  try {
    const request = parse(argv);
    await (request.append
      ? appendCapture(request, deps)
      : capture(request, deps));
    return 0;
  } catch (error) {
    deps.print((error as Error).message);
    if (!(error instanceof UsageError)) return 1;
    deps.print(CAPTURE_USAGE);
    return 2;
  }
}
