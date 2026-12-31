/**
 * Records the program's speed, running cost and size against a fake emulator. Linux only: processor
 * use and memory come from /proc. Run `bun scripts/baseline.ts` from anywhere in the checkout.
 */
import { mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { cpus, tmpdir, totalmem } from "node:os";
import { join, resolve } from "node:path";
import { $ } from "bun";
import {
  FIXTURE_ENV,
  fixtureBridge,
  freePort,
  writeBridgeConfig,
} from "../server/test/support/fixture-bridge";
import { buildConfig } from "./build-exe";

const REPO = resolve(import.meta.dir, "..");
// A wild battle fills every resource, so each tick decodes as much as a tick can.
const FIXTURE = join(
  REPO,
  "server/test/fixtures/emerald-us-1.0/wild-battle-turn-1.fixture.json",
);
// `boxes` is left out: its read cycles are excluded from the latency budget (spec §8.9).
const TOPICS = "status,party,player,bag,battle";
// Current HP of the first party member in Emerald US 1.0. It sits outside the encrypted data.
const FIRST_MON_HP = 0x244ec + 86;
const WAIT_MS = 10_000;
const LATENCY_SAMPLES = 1000;
const STARTUP_RUNS = 25;
const COST_WINDOW_MS = 30_000;
/** The unit of the CPU times in /proc/<pid>/stat. Linux fixes it at 100 a second. */
const PROC_TICKS_PER_SECOND = 100;

export interface Latency {
  readonly count: number;
  readonly p50: number;
  readonly p99: number;
  readonly max: number;
}

/** Nearest rank, on values sorted ascending. */
const percentile = (sorted: readonly number[], share: number) =>
  sorted[Math.ceil(sorted.length * share) - 1] as number;

async function until<T>(what: string, probe: () => T | Promise<T>) {
  const deadline = performance.now() + WAIT_MS;
  while (performance.now() < deadline) {
    const found = await probe();
    if (found) return found;
    await Bun.sleep(2);
  }
  throw new Error(`timed out waiting for ${what}`);
}

/** Starts the program on a fake emulator and resolves once it has identified the game. */
async function start(command: readonly string[]) {
  const data = await mkdtemp(join(tmpdir(), "pmr-baseline-"));
  const { bridge, memory } = await fixtureBridge(FIXTURE);
  await writeBridgeConfig(data, bridge.port);
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;

  const spawnedAt = performance.now();
  const program = Bun.spawn(
    [...command, "--no-browser", "--port", String(port), "--data-dir", data],
    {
      cwd: REPO,
      stdout: "ignore",
      stderr: "inherit",
      env: { ...process.env, ...FIXTURE_ENV },
    },
  );
  const stop = async () => {
    program.kill("SIGTERM");
    await program.exited;
    bridge.stop();
    await rm(data, { recursive: true, force: true });
  };
  try {
    await until("the game", async () => {
      if (program.exitCode !== null)
        throw new Error(`the program exited ${program.exitCode}`);
      const response = await fetch(`${url}/api/v2/status`).catch(() => null);
      const status = (await response?.json()) as { state?: string } | undefined;
      return status?.state === "game";
    });
  } catch (error) {
    await stop();
    throw error;
  }
  const startupMs = performance.now() - spawnedAt;
  return { url, pid: program.pid, bridge, memory, startupMs, stop };
}

/** Holds an event stream open and reports each event as it arrives. */
async function subscribe(
  url: string,
  onEvent: (topic: string, data: string) => void,
) {
  const abort = new AbortController();
  const response = await fetch(`${url}/api/v2/events?topics=${TOPICS}`, {
    signal: abort.signal,
  });
  if (!response.ok || !response.body)
    throw new Error(`the stream answered ${response.status}`);
  const body = response.body;
  const reading = (async () => {
    const decoder = new TextDecoder();
    let text = "";
    for await (const chunk of body) {
      text += decoder.decode(chunk, { stream: true });
      const frames = text.split("\n\n");
      text = frames.pop() as string;
      for (const frame of frames) {
        const event = /^event: (.+)\ndata: (.+)$/.exec(frame);
        if (event) onEvent(event[1] as string, event[2] as string);
      }
    }
  })().catch((error) => {
    if (!abort.signal.aborted) throw error;
  });
  return () => {
    abort.abort();
    return reading;
  };
}

/**
 * Times from the fake emulator sending changed game data to a client receiving the update. That
 * includes both loopback hops, so the server's own share is no larger.
 */
export async function measureLatency(
  command: readonly string[],
  samples: number,
): Promise<Latency> {
  const run = await start(command);
  try {
    let hp: number | null = null;
    let receivedAt = 0;
    const unsubscribe = await subscribe(run.url, (topic, data) => {
      if (topic !== "party") return;
      receivedAt = performance.now();
      hp = JSON.parse(data).pokemon[0].hp;
    });
    await until("the first party event", () => hp !== null);

    const { bridge, memory } = run;
    let sentAt = 0;
    let wanted = 0;
    const answer = bridge.onRead;
    bridge.onRead = (read, socket) => {
      const carriesChange = read.ranges.some(
        (r) =>
          r.domain === "ewram" &&
          r.offset <= FIRST_MON_HP &&
          FIRST_MON_HP < r.offset + r.length,
      );
      if (
        carriesChange &&
        sentAt === 0 &&
        memory.ewram[FIRST_MON_HP] === wanted
      )
        sentAt = performance.now();
      answer(read, socket);
    };

    const times: number[] = [];
    for (let i = 0; i < samples; i++) {
      wanted = hp === 1 ? 2 : 1;
      sentAt = 0;
      memory.ewram[FIRST_MON_HP] = wanted;
      await until(`HP ${wanted}`, () => sentAt > 0 && hp === wanted);
      times.push(receivedAt - sentAt);
    }
    await unsubscribe();

    times.sort((a, b) => a - b);
    return {
      count: times.length,
      p50: percentile(times, 0.5),
      p99: percentile(times, 0.99),
      max: times.at(-1) as number,
    };
  } finally {
    await run.stop();
  }
}

async function cpuSeconds(pid: number) {
  const line = await Bun.file(`/proc/${pid}/stat`).text();
  // The fields after the command name, which may itself hold spaces. utime and stime are 14 and 15.
  const fields = line.slice(line.lastIndexOf(")") + 2).split(" ");
  return (Number(fields[11]) + Number(fields[12])) / PROC_TICKS_PER_SECOND;
}

async function memoryMb(pid: number, field: "VmRSS" | "VmHWM") {
  const status = await Bun.file(`/proc/${pid}/status`).text();
  const kb = new RegExp(`${field}:\\s+(\\d+) kB`).exec(status)?.[1];
  return Number(kb) / 1024;
}

/** Processor use and memory while one client streams a game that isn't changing. */
async function measureCost(command: readonly string[]) {
  const run = await start(command);
  try {
    const unsubscribe = await subscribe(run.url, () => {});
    const before = await cpuSeconds(run.pid);
    const startedAt = performance.now();
    await Bun.sleep(COST_WINDOW_MS);
    const used = (await cpuSeconds(run.pid)) - before;
    const cpuPercent = (100 * used * 1000) / (performance.now() - startedAt);
    const rssMb = await memoryMb(run.pid, "VmRSS");
    const peakRssMb = await memoryMb(run.pid, "VmHWM");
    await unsubscribe();
    return { cpuPercent, rssMb, peakRssMb };
  } finally {
    await run.stop();
  }
}

/** Median time from starting the process to the API reporting the game. */
async function measureStartup(command: readonly string[]) {
  const times: number[] = [];
  for (let i = 0; i < STARTUP_RUNS; i++) {
    const run = await start(command);
    times.push(run.startupMs);
    await run.stop();
  }
  return percentile(
    times.sort((a, b) => a - b),
    0.5,
  );
}

async function buildApp() {
  // The release build embeds the generated notices. Without this the size and memory depend on
  // whatever copy the checkout happens to hold.
  await $`bun run notices`.cwd(REPO).quiet();
  const outfile = join(REPO, "out/baseline/pokemon-memory-reader");
  await mkdir(join(REPO, "out/baseline"), { recursive: true });
  await Bun.build(buildConfig({ outfile }));
  return outfile;
}

async function packageBytes() {
  const api = join(REPO, "api");
  await $`bun run build`.cwd(api).quiet();
  // npm lists the packed packages as an array or keyed by name, depending on its version.
  const packed: Record<string, { unpackedSize: number }> =
    await $`npm pack --dry-run --json`.cwd(api).quiet().json();
  return Object.values(packed)[0]?.unpackedSize as number;
}

if (import.meta.main) {
  const app = await buildApp();
  const latency = await measureLatency([app], LATENCY_SAMPLES);
  const cost = await measureCost([app]);
  const startupMs = await measureStartup([app]);
  const ms = (value: number) => `${value.toFixed(2)} ms`;
  const mb = (bytes: number) =>
    `${(bytes / 1e6).toFixed(2)} MB (${bytes} bytes)`;
  console.log(
    [
      `machine: ${cpus()[0]?.model}, ${cpus().length} threads, ${(totalmem() / 2 ** 30).toFixed(0)} GiB, ${(await $`uname -sr`.text()).trim()}, Bun ${Bun.version}`,
      `commit: ${(await $`git rev-parse --short HEAD`.cwd(REPO).text()).trim()}`,
      `latency: ${latency.count} updates, p50 ${ms(latency.p50)}, p99 ${ms(latency.p99)}, max ${ms(latency.max)}`,
      `processor: ${cost.cpuPercent.toFixed(2)}% of one core over ${COST_WINDOW_MS / 1000} s`,
      `memory: ${cost.rssMb.toFixed(1)} MB resident, ${cost.peakRssMb.toFixed(1)} MB peak`,
      `startup: ${ms(startupMs)} median of ${STARTUP_RUNS}`,
      `package unpacked: ${mb(await packageBytes())}`,
      `app: ${mb((await stat(app)).size)}`,
    ].join("\n"),
  );
}
