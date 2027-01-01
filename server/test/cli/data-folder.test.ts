import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  chmod,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  utimes,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DATA_SUBFOLDERS,
  defaultDataFolder,
  ensureDataFolder,
  installBridges,
  resolvePaths,
} from "../../src/data-folder";
import { silentLog } from "../../src/log";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "pmr-data-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

test("the default folder follows each OS's convention", () => {
  const home = "/home/ash";
  expect(defaultDataFolder({ platform: "linux", env: {}, home })).toBe(
    join(home, ".local", "share", "pokemon-memory-reader"),
  );
  expect(
    defaultDataFolder({
      platform: "linux",
      env: { XDG_DATA_HOME: "/xdg" },
      home,
    }),
  ).toBe(join("/xdg", "pokemon-memory-reader"));
  expect(defaultDataFolder({ platform: "darwin", env: {}, home })).toBe(
    join(home, "Library", "Application Support", "pokemon-memory-reader"),
  );
  expect(
    defaultDataFolder({
      platform: "win32",
      env: { APPDATA: "C:\\Roaming" },
      home,
    }),
  ).toBe(join("C:\\Roaming", "pokemon-memory-reader"));
  expect(defaultDataFolder({ platform: "win32", env: {}, home })).toBe(
    join(home, "AppData", "Roaming", "pokemon-memory-reader"),
  );
});

test("ensureDataFolder creates the root and its subfolders, and can run twice", async () => {
  const target = join(root, "nested", "data");
  await ensureDataFolder(target);
  await ensureDataFolder(target);
  for (const name of DATA_SUBFOLDERS)
    expect((await stat(join(target, name))).isDirectory()).toBe(true);
  expect((await readdir(target)).sort()).toEqual([...DATA_SUBFOLDERS].sort());
});

// Root writes anywhere, and Windows has no such mode.
test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "ensureDataFolder fails on a read-only folder that already has its subfolders",
  async () => {
    await ensureDataFolder(root);
    await chmod(root, 0o555);
    try {
      await expect(ensureDataFolder(root)).rejects.toThrow();
    } finally {
      await chmod(root, 0o755);
    }
  },
);

test("an empty APPDATA and a relative XDG folder fall back to the default", () => {
  const home = "/home/ash";
  expect(
    defaultDataFolder({ platform: "win32", env: { APPDATA: "" }, home }),
  ).toBe(join(home, "AppData", "Roaming", "pokemon-memory-reader"));
  const relative = { XDG_DATA_HOME: "data", XDG_CONFIG_HOME: "config" };
  const paths = resolvePaths({ platform: "linux", env: relative, home });
  expect(paths.dataFolder).toBe(
    join(home, ".local", "share", "pokemon-memory-reader"),
  );
  expect(paths.configFile).toBe(
    join(home, ".config", "pokemon-memory-reader", "config.json"),
  );
});

test("installBridges writes the file, and rewrites only when the content changed", async () => {
  await ensureDataFolder(root);
  const path = join(root, "bridges", "mgba.lua");
  await installBridges(root, { mgba: "one" }, silentLog);
  expect(await readFile(path, "utf8")).toBe("one");

  const old = new Date(2000, 0, 1);
  await utimes(path, old, old);
  await installBridges(root, { mgba: "one" }, silentLog);
  expect((await stat(path)).mtime.getTime()).toBe(old.getTime());

  await installBridges(root, { mgba: "two" }, silentLog);
  expect(await readFile(path, "utf8")).toBe("two");
});

test("a failed write is logged and does not throw", async () => {
  // No bridges/ folder, so the write fails.
  const errors: string[] = [];
  await installBridges(
    root,
    { mgba: "x" },
    {
      ...silentLog,
      error: (message) => void errors.push(message),
    },
  );
  expect(errors).toHaveLength(1);
});

test("each OS puts config.json where the spec says", () => {
  const home = "/home/ash";
  const at = (platform: NodeJS.Platform, env: Record<string, string>) =>
    resolvePaths({ platform, env, home });

  expect(at("linux", {})).toEqual({
    dataFolder: join(home, ".local", "share", "pokemon-memory-reader"),
    configFile: join(home, ".config", "pokemon-memory-reader", "config.json"),
    profilesFolder: join(
      home,
      ".local",
      "share",
      "pokemon-memory-reader",
      "profiles",
    ),
    iconsFolder: join(
      home,
      ".local",
      "share",
      "pokemon-memory-reader",
      "icons",
    ),
    iconCacheFolder: join(
      home,
      ".local",
      "share",
      "pokemon-memory-reader",
      "icon-cache",
    ),
  });
  const xdg = at("linux", { XDG_DATA_HOME: "/data", XDG_CONFIG_HOME: "/conf" });
  expect(xdg.dataFolder).toBe(join("/data", "pokemon-memory-reader"));
  expect(xdg.configFile).toBe(
    join("/conf", "pokemon-memory-reader", "config.json"),
  );

  const mac = at("darwin", {});
  const macData = join(
    home,
    "Library",
    "Application Support",
    "pokemon-memory-reader",
  );
  expect(mac.dataFolder).toBe(macData);
  expect(mac.configFile).toBe(join(macData, "config.json"));

  const win = at("win32", { APPDATA: "C:\\Roaming" });
  expect(win.dataFolder).toBe(join("C:\\Roaming", "pokemon-memory-reader"));
  expect(win.configFile).toBe(join(win.dataFolder, "config.json"));
});

test("--data-dir, then PMR_DATA_DIR, move everything including config.json on every OS", () => {
  const home = "/home/ash";
  for (const platform of ["linux", "darwin", "win32"] as const) {
    const env = { PMR_DATA_DIR: "/from-env", XDG_CONFIG_HOME: "/conf" };
    expect(resolvePaths({ platform, env, home }).configFile).toBe(
      join("/from-env", "config.json"),
    );
    const flagged = resolvePaths({
      platform,
      env,
      home,
      dataDirFlag: "/from-flag",
    });
    expect(flagged.dataFolder).toBe("/from-flag");
    expect(flagged.configFile).toBe(join("/from-flag", "config.json"));
    expect(flagged.profilesFolder).toBe(join("/from-flag", "profiles"));
  }
  // An empty value is no value.
  expect(
    resolvePaths({ platform: "linux", env: { PMR_DATA_DIR: "" }, home })
      .dataFolder,
  ).toBe(join(home, ".local", "share", "pokemon-memory-reader"));
});
