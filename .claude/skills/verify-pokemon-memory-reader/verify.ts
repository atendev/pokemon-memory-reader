#!/usr/bin/env bun
/**
 * Verification harness: the real program, fed by a fake mGBA bridge that serves a committed RAM
 * fixture, driven over HTTP and in a headless browser. Run it from the repo root; see SKILL.md.
 */
import { closeSync, existsSync, openSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { loadFixture, recordedRegions } from "../../../server/src/fixture/file";
import { diffValues, loadGolden } from "../../../server/src/fixture/golden";
import { FakeBridge } from "../../../server/test/bridge/fake-bridge";
import {
  emeraldMemory,
  serve,
} from "../../../server/test/support/emerald-memory";

const REPO = resolve(import.meta.dir, "../../..");
const DEFAULT_FIXTURE = "server/test/fixtures/emerald-us-1.0/full-party-status";

interface State {
  readonly pid: number;
  readonly url: string;
  readonly bridgePort: number;
  readonly fixture: string;
}

const fail = (message: string): never => {
  console.error(`FAIL ${message}`);
  process.exit(1);
};

const stateFile = (run: string) => join(run, "state.json");

async function readState(run: string): Promise<State> {
  if (!existsSync(stateFile(run))) fail(`no instance in ${run}: run launch`);
  return Bun.file(stateFile(run)).json();
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

async function getJson(url: string): Promise<Record<string, unknown>> {
  const response = await fetch(url);
  if (!response.ok) fail(`GET ${url} answered ${response.status}`);
  return response.json() as Promise<Record<string, unknown>>;
}

function freePort(): Promise<number> {
  return new Promise((done, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() =>
        typeof address === "object" && address
          ? done(address.port)
          : reject(new Error("no port")),
      );
    });
  });
}

/** The long-lived half of `launch`: holds the fake bridge and the program until it is signalled. */
async function host(run: string, fixturePath: string): Promise<void> {
  const fixture = await loadFixture(
    resolve(REPO, `${fixturePath}.fixture.json`),
  );
  if (fixture.profileId !== "emerald-us-1.0")
    fail("only emerald-us-1.0 fixtures have a synthetic header here");

  const memory = emeraldMemory([]);
  const rom = new Uint8Array(0x1000000);
  rom.set(memory.rom);
  memory.rom = rom;
  memory.ewram.fill(0);
  for (const { domain, offset, bytes } of recordedRegions(fixture))
    memory[domain].set(bytes, offset);

  const bridge = new FakeBridge();
  bridge.game = {
    platform: "gba",
    romName: "Emerald",
    // Emerald US 1.0's CRC32, so identification is exact.
    crc32: "1f1c08fb",
    sha1: null,
    domains: { rom: rom.length, ewram: 0x40000, iwram: 0x8000 },
  };
  bridge.onRead = (read, socket) =>
    bridge.reply(socket, read.id, serve(memory, read.ranges));
  bridge.start();

  const data = join(run, "data");
  await mkdir(data, { recursive: true });
  // Pinned to mGBA with every endpoint on a private port, so a real emulator on this machine is never touched.
  await writeFile(
    join(data, "config.json"),
    JSON.stringify({
      adapter: "mgba",
      adapters: {
        mgba: { host: "127.0.0.1", port: bridge.port },
        bizhawk: { host: "127.0.0.1", port: await freePort() },
        retroarch: { host: "127.0.0.1", port: await freePort() },
      },
      icons: { mode: "local", baseUrl: null },
    }),
  );

  const port = await freePort();
  const exe = process.env.PMR_EXECUTABLE;
  const program = Bun.spawn(
    [
      ...(exe ? [resolve(exe)] : [process.execPath, "server/src/main.ts"]),
      "--no-browser",
      "--port",
      String(port),
      "--data-dir",
      data,
    ],
    {
      cwd: REPO,
      stdout: Bun.file(join(run, "program.log")),
      stderr: Bun.file(join(run, "program.err.log")),
      env: {
        ...process.env,
        PMR_UPDATE_CHECK: "off",
        // The support flags are false until the owner confirms fixtures (spec §12.8).
        PMR_ASSUME_SUPPORTED: "gen3",
      },
    },
  );

  let down = false;
  process.on("SIGHUP", () => {
    down = !down;
    if (down) bridge.stop();
    else bridge.start(bridge.port);
    console.log(down ? "bridge down" : "bridge up");
  });
  const stop = () => {
    program.kill("SIGTERM");
    bridge.stop();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);

  const state: State = {
    pid: process.pid,
    url: `http://127.0.0.1:${port}`,
    bridgePort: bridge.port,
    fixture: fixturePath,
  };
  await writeFile(stateFile(run), JSON.stringify(state));
  process.exit(await program.exited);
}

async function launch(run: string, fixturePath: string): Promise<void> {
  await mkdir(run, { recursive: true });
  if ((await readdir(run)).includes("state.json"))
    fail(`${run} already holds an instance: stop it or pick another run dir`);
  const log = openSync(join(run, "host.log"), "a");
  const child = Bun.spawn(
    [process.execPath, import.meta.path, "host", run, fixturePath],
    { cwd: REPO, stdout: log, stderr: log, detached: true },
  );
  child.unref();
  closeSync(log);

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    if (existsSync(stateFile(run))) {
      const state = await readState(run);
      try {
        const status = await (await fetch(`${state.url}/api/v2/status`)).json();
        if ((status as { state: string }).state === "game") {
          console.log(`READY ${state.url} (fixture ${state.fixture})`);
          return;
        }
      } catch {
        // Not listening yet.
      }
    }
    await Bun.sleep(100);
  }
  child.kill("SIGTERM");
  fail(`not ready: read ${run}/host.log, program.log and program.err.log`);
}

async function doctor(run: string): Promise<void> {
  const state = await readState(run);
  if (!alive(state.pid)) fail(`host process ${state.pid} is gone`);
  const about = await getJson(`${state.url}/about`);
  const status = await getJson(`${state.url}/api/v2/status`);
  console.log(`url ${state.url}\nfixture ${state.fixture}`);
  console.log(`version ${about.versionLine}`);
  console.log(`status ${JSON.stringify(status)}`);
  if (status.state !== "game") fail(`state is ${status.state}, not game`);
  console.log("OK");
}

/** Deep-compares each resource the fixture's approved golden holds with what the API serves. */
async function check(run: string, evidence: string): Promise<void> {
  const state = await readState(run);
  const golden = await loadGolden(
    resolve(REPO, `${state.fixture}.expected.json`),
  );
  await mkdir(evidence, { recursive: true });
  let differences = 0;
  for (const [topic, expected] of Object.entries(golden.resources)) {
    const body = await getJson(`${state.url}/api/v2/${topic}`);
    await writeFile(
      join(evidence, `${topic}.json`),
      `${JSON.stringify(body, null, 2)}\n`,
    );
    // A golden holds only decoded fields; the API adds its envelope around them.
    const served = Object.fromEntries(
      Object.keys(expected as object).map((key) => [key, body[key]]),
    );
    const lines = diffValues(expected, served, topic);
    differences += lines.length;
    console.log(
      `${topic}: ${lines.length === 0 ? "matches golden" : "DIFFERS"}`,
    );
    for (const line of lines.slice(0, 20)) console.log(`  ${line}`);
  }
  if (differences > 0) fail(`${differences} values differ from the golden`);
}

async function chromePath(): Promise<string> {
  if (process.env.BUN_CHROME_PATH) return process.env.BUN_CHROME_PATH;
  const found = await Array.fromAsync(
    new Bun.Glob("chromium_headless_shell-*/*/chrome-headless-shell").scan({
      cwd: join(homedir(), ".cache/ms-playwright"),
      absolute: true,
      onlyFiles: true,
    }),
  ).catch(() => []);
  const path = found.sort().at(-1) ?? Bun.which("chromium");
  return path ?? fail("no headless Chromium: set BUN_CHROME_PATH");
}

/** Opens a screen headless, optionally clicks a selector, and saves a screenshot and the page text. */
async function shot(
  run: string,
  screen: string,
  out: string,
  click?: string,
): Promise<void> {
  const state = await readState(run);
  await mkdir(resolve(out, ".."), { recursive: true });
  const view = new Bun.WebView({
    backend: { type: "chrome", path: await chromePath() },
    width: 1280,
    height: 900,
  });
  try {
    await view.navigate(`${state.url}/#/${screen}`);
    // The data arrives over the event stream after the page loads.
    await Bun.sleep(1500);
    if (click) {
      await view.click(click);
      await Bun.sleep(500);
    }
    const text = String(await view.evaluate("document.body.innerText"));
    await Bun.write(`${out}.png`, await view.screenshot());
    await Bun.write(`${out}.txt`, `${text}\n`);
    console.log(text);
    console.log(`saved ${out}.png and ${out}.txt`);
  } finally {
    view.close();
  }
}

async function stop(run: string): Promise<void> {
  const state = await readState(run);
  if (alive(state.pid)) process.kill(state.pid, "SIGTERM");
  const deadline = Date.now() + 5000;
  while (alive(state.pid) && Date.now() < deadline) await Bun.sleep(50);
  if (alive(state.pid)) fail(`host ${state.pid} did not exit`);
  await rm(join(run, "data"), { recursive: true, force: true });
  await rm(stateFile(run));
  console.log("stopped");
}

const [command, runArg, ...rest] = process.argv.slice(2);
if (!command || !runArg)
  fail("usage: verify.ts launch|doctor|check|shot|bridge|stop <run-dir> ...");
const run = resolve(runArg as string);
switch (command) {
  case "launch":
    await launch(run, rest[0] ?? DEFAULT_FIXTURE);
    break;
  case "host":
    await host(run, rest[0] as string);
    break;
  case "doctor":
    await doctor(run);
    break;
  case "check":
    await check(run, resolve(rest[0] ?? join(run, "evidence")));
    break;
  case "shot":
    if (!rest[0] || !rest[1]) fail("shot <run-dir> <screen> <out> [selector]");
    await shot(run, rest[0] as string, resolve(rest[1] as string), rest[2]);
    break;
  case "bridge":
    process.kill((await readState(run)).pid, "SIGHUP");
    console.log("toggled the fake bridge; see host.log");
    break;
  case "stop":
    await stop(run);
    break;
  default:
    fail(`unknown command ${command}`);
}
