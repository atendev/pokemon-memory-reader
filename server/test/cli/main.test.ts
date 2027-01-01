import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { networkAddresses } from "../../src/app/addresses";
import radicalRed from "../../src/profile/builtin/radical-red-4.1.json";
import { APP_VERSION } from "../../src/version";

const MAIN = join(import.meta.dir, "../../src/main.ts");

async function run(args: readonly string[]) {
  const child = Bun.spawn(["bun", MAIN, ...args], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { stdout, stderr, code };
}

test("--version prints the version line and exits 0", async () => {
  const { stdout, code } = await run(["--version"]);
  expect(code).toBe(0);
  expect(stdout.trim()).toMatch(
    new RegExp(`^${APP_VERSION.replaceAll(".", "\\.")} \\(\\S+, \\S+\\)$`),
  );
});

test("a bad flag prints the usage and exits 2", async () => {
  const { stderr, code } = await run(["--port", "nope"]);
  expect(code).toBe(2);
  expect(stderr).toContain("--port needs");
  expect(stderr).toContain("Usage:");
});

test("a port already in use exits 1 with a clear message", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const blocker = createServer();
  await new Promise<void>((resolve) =>
    blocker.listen(0, "127.0.0.1", () => resolve()),
  );
  const address = blocker.address();
  const port = typeof address === "object" && address ? address.port : 0;
  try {
    const { stderr, code } = await run([
      "--no-browser",
      "--port",
      String(port),
      "--data-dir",
      dataDir,
    ]);
    expect(code).toBe(1);
    expect(stderr).toContain(`Port ${port}`);
    expect(stderr).toContain("already in use");
  } finally {
    blocker.close();
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("starting the server loads the built-in profiles and names them", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const probe = createServer();
  await new Promise<void>((resolve) =>
    probe.listen(0, "127.0.0.1", () => resolve()),
  );
  const address = probe.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await new Promise((resolve) => probe.close(resolve));
  const child = Bun.spawn(
    [
      "bun",
      MAIN,
      "--no-browser",
      "--port",
      String(port),
      "--data-dir",
      dataDir,
    ],
    { stdin: "ignore", stdout: "pipe", stderr: "pipe" },
  );
  try {
    const reader = child.stdout.getReader();
    const decoder = new TextDecoder();
    let out = "";
    while (!out.includes("Viewer:")) {
      const { value, done } = await reader.read();
      if (done) break;
      out += decoder.decode(value);
    }
    expect(out).toContain(
      "Profiles: blue-us-1.0, crystal-us-1.0, crystal-us-1.1, emerald-us-1.0",
    );
  } finally {
    child.kill("SIGKILL");
    await child.exited;
    await rm(dataDir, { recursive: true, force: true });
  }
});

async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) =>
    probe.listen(0, "127.0.0.1", () => resolve()),
  );
  const address = probe.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** Starts the program, waits for the "Viewer:" line and returns everything printed so far. */
async function startWith(args: readonly string[]) {
  const child = Bun.spawn(["bun", MAIN, "--no-browser", ...args], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  const reader = child.stdout.getReader();
  const decoder = new TextDecoder();
  let out = "";
  while (!out.includes("Viewer:")) {
    const { value, done } = await reader.read();
    if (done) break;
    out += decoder.decode(value);
  }
  return { child, out };
}

test("a missing config file is reported and nothing is written", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const { child, out } = await startWith([
    "--port",
    String(await freePort()),
    "--data-dir",
    dataDir,
  ]);
  try {
    expect(out).toContain(`Data folder: ${dataDir}`);
    expect(out).toContain(
      `Config file: ${join(dataDir, "config.json")} (not created yet, using defaults)`,
    );
    expect(await Bun.file(join(dataDir, "config.json")).exists()).toBe(false);
  } finally {
    child.kill("SIGKILL");
    await child.exited;
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("the file's port is used, and a flag beats it", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const filePort = await freePort();
  await writeFile(
    join(dataDir, "config.json"),
    JSON.stringify({ port: filePort, pollHz: 500 }),
  );
  const fromFile = await startWith(["--data-dir", dataDir]);
  try {
    expect(fromFile.out).toContain(`Viewer: http://127.0.0.1:${filePort}`);
    expect(fromFile.out).toContain(
      `Config file: ${join(dataDir, "config.json")}\n`,
    );
  } finally {
    fromFile.child.kill("SIGKILL");
    await fromFile.child.exited;
  }

  const flagPort = await freePort();
  const fromFlag = await startWith([
    "--data-dir",
    dataDir,
    "--port",
    String(flagPort),
  ]);
  try {
    expect(fromFlag.out).toContain(`Viewer: http://127.0.0.1:${flagPort}`);
  } finally {
    fromFlag.child.kill("SIGKILL");
    await fromFlag.child.exited;
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("a malformed config file warns on stderr and the program runs on the defaults", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  await writeFile(join(dataDir, "config.json"), "{ not json");
  const { child, out } = await startWith([
    "--data-dir",
    dataDir,
    "--port",
    String(await freePort()),
  ]);
  try {
    expect(out).toContain("Viewer:");
    const reader = child.stderr.getReader();
    const { value } = await reader.read();
    const text = new TextDecoder().decode(value);
    expect(text).toContain("[error] config file");
    expect(text).toContain(join(dataDir, "config.json"));
    expect(text).toContain("not valid JSON");
  } finally {
    child.kill("SIGKILL");
    await child.exited;
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("a live mGBA endpoint change regenerates the served and installed script and flags the loaded one", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const port = await freePort();
  const first = await freePort();
  const second = await freePort();
  await writeFile(
    join(dataDir, "config.json"),
    JSON.stringify({
      version: 1,
      adapters: { mgba: { host: "127.0.0.1", port: first } },
    }),
  );
  const { child } = await startWith([
    "--port",
    String(port),
    "--data-dir",
    dataDir,
  ]);
  const base = `http://127.0.0.1:${port}`;
  const served = async () => (await fetch(`${base}/bridges/mgba.lua`)).text();
  const stale = async () =>
    (
      (await (await fetch(`${base}/adapters`)).json()) as {
        adapters: { id: string; scriptStale: boolean }[];
      }
    ).adapters.find((a) => a.id === "mgba")?.scriptStale;
  const put = (body: unknown) =>
    fetch(`${base}/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  try {
    expect(await served()).toContain(`local PORT = ${first}`);
    expect(await stale()).toBe(false);

    // An endpoint that does not change leaves the script and the flag alone.
    expect((await put({ adapters: { mgba: { port: first } } })).status).toBe(
      200,
    );
    expect(await served()).toContain(`local PORT = ${first}`);
    expect(await stale()).toBe(false);

    expect((await put({ adapters: { mgba: { port: second } } })).status).toBe(
      200,
    );
    const deadline = Date.now() + 5000;
    while (!(await served()).includes(`local PORT = ${second}`)) {
      if (Date.now() > deadline) throw new Error("the script never changed");
      await Bun.sleep(50);
    }
    expect(await served()).not.toContain(`local PORT = ${first}`);
    expect(
      await Bun.file(join(dataDir, "bridges", "mgba.lua")).text(),
    ).toContain(`local PORT = ${second}`);
    expect(await stale()).toBe(true);
  } finally {
    child.kill("SIGKILL");
    await child.exited;
    await rm(dataDir, { recursive: true, force: true });
  }
}, 30_000);

test("a wildcard mGBA host in config.json starts on loopback with a warning, and saving one is refused", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const port = await freePort();
  const bridgePort = await freePort();
  await writeFile(
    join(dataDir, "config.json"),
    JSON.stringify({
      adapters: { mgba: { host: "0.0.0.0", port: bridgePort } },
    }),
  );
  const { child } = await startWith([
    "--port",
    String(port),
    "--data-dir",
    dataDir,
  ]);
  const base = `http://127.0.0.1:${port}`;
  const save = (body: unknown) =>
    fetch(`${base}/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  try {
    const script = await fetch(`${base}/bridges/mgba.lua`);
    expect(script.status).toBe(200);
    expect(await script.text()).toContain("127.0.0.1");

    expect(
      (await save({ adapters: { mgba: { host: "0.0.0.0" } } })).status,
    ).toBe(400);
    expect((await save({ pollHz: 15 })).status).toBe(200);
  } finally {
    child.kill("SIGKILL");
    await child.exited;
  }
  expect(await new Response(child.stderr).text()).toContain(
    "adapters.mgba.host is invalid",
  );
  await rm(dataDir, { recursive: true, force: true });
}, 30_000);

test("bound to every address, it prints one this machine can open and one per network address", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const port = await freePort();
  const { child, out } = await startWith([
    "--host",
    "0.0.0.0",
    "--port",
    String(port),
    "--data-dir",
    dataDir,
  ]);
  try {
    expect(out).toContain(`Viewer: http://127.0.0.1:${port}\n`);
    expect(out).not.toContain("http://0.0.0.0");
    for (const address of networkAddresses())
      expect(out).toContain(`On your network: http://${address}:${port}\n`);
  } finally {
    child.kill("SIGKILL");
    await child.exited;
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("a host this machine doesn't have exits 1 and says how to fix it", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  const configFile = join(dataDir, "config.json");
  // 192.0.2.0/24 is reserved for documentation, so no machine has it.
  await writeFile(configFile, JSON.stringify({ host: "192.0.2.1" }));
  try {
    const { stderr, code } = await run(["--no-browser", "--data-dir", dataDir]);
    expect(code).toBe(1);
    expect(stderr).toContain("192.0.2.1");
    expect(stderr).toContain(configFile);
    expect(stderr).toContain("--host 127.0.0.1");
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("a hack profile in the profiles folder is loaded, and a broken one is only a warning", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "pmr-main-"));
  await mkdir(join(dataDir, "profiles"));
  await writeFile(
    join(dataDir, "profiles", "my-hack.json"),
    JSON.stringify({
      ...radicalRed,
      id: "my-hack-1.0",
      name: "My Hack",
      identify: { crc32: ["0badf00d"] },
    }),
  );
  await writeFile(join(dataDir, "profiles", "broken.json"), "{ nope");
  const { child, out } = await startWith([
    "--port",
    String(await freePort()),
    "--data-dir",
    dataDir,
  ]);
  try {
    expect(out).toMatch(/^Profiles: .*\bmy-hack-1\.0\b/m);
  } finally {
    child.kill("SIGKILL");
    await child.exited;
    await rm(dataDir, { recursive: true, force: true });
  }
  expect(await new Response(child.stderr).text()).toContain(
    join(dataDir, "profiles", "broken.json"),
  );
});
