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
import { anonymizeGen3 } from "./anonymize";
import { captureMemory } from "./capture";
import { decodeFixture, fixtureProfiles } from "./decode";
import { dumpAdapter } from "./dump";
import { buildFixture, type FixtureFile, serializeFixture } from "./file";

export const CAPTURE_USAGE = `Usage: bun run fixture:capture <profile-id> <state-slug> [options]

  --description <text>       what the game shows right now
  --anonymize                replace the player name, OT names and trainer IDs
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

interface Request {
  readonly profile: Profile;
  readonly slug: string;
  readonly description: string;
  readonly anonymize: boolean;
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
  if (values.anonymize && profile.dataFormat !== "gen3")
    throw new UsageError("--anonymize only knows Gen 3.");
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
    anonymize: values.anonymize ?? false,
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
    if (request.anonymize) anonymizeGen3(memory);
    fixture = buildFixture(
      {
        profileId: profile.id,
        dataFormat: profile.dataFormat,
        emulator: source.emulator,
        adapter: source.adapterName,
        captureToolVersion: APP_VERSION,
        captureDate: new Date().toISOString(),
        anonymized: request.anonymize,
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
    `Check the draft against the game. If it's right, rename it to ${slug}.expected.json and list the fields you checked in "verified".`,
  );
  if (await Bun.file(join(dir, `${slug}.expected.json`)).exists())
    deps.print(
      `Note: ${slug}.expected.json already exists and was left as it is.`,
    );
}

/** `bun run fixture:capture` (spec §12.4). Returns the exit code: 0 written, 1 failed, 2 bad arguments. */
export async function runCapture(
  argv: readonly string[],
  deps: CaptureDeps,
): Promise<number> {
  try {
    await capture(parse(argv), deps);
    return 0;
  } catch (error) {
    deps.print((error as Error).message);
    if (!(error instanceof UsageError)) return 1;
    deps.print(CAPTURE_USAGE);
    return 2;
  }
}
