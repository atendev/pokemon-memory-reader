import { spawn } from "node:child_process";
import { join } from "node:path";
import viewer from "../../viewer/src/index.html";
import { LGPL_COMPONENTS } from "../../viewer/src/lgpl";
import { createBridgeAdapter } from "./adapter/bridge/adapter";
import { PROTOCOL } from "./adapter/bridge/constants";
import { createRetroArchAdapter } from "./adapter/retroarch/adapter";
import { createSelector } from "./adapter/selector";
import { viewerUrls } from "./app/addresses";
import {
  BRIDGE_LABELS,
  BRIDGE_NAMES,
  type BridgeEndpoint,
  type BridgeName,
  generateBridges,
} from "./bridges";
import { buildCommit, buildTarget, versionLine } from "./build-info";
import { type Command, parseArgs, USAGE } from "./cli";
import { systemClock } from "./clock";
import { logConfigIssues, readConfigFile, resolveConfig } from "./config";
import { ensureDataFolder, installBridges, resolvePaths } from "./data-folder";
import { assumeSupported } from "./format/support";
import { createIconService } from "./icons/service";
import { openPickStore } from "./identify/pick-store";
import { consoleLog } from "./log";
import { loadNotices } from "./notices";
import { builtinProfiles } from "./profile/builtin";
import { loadStartupProfiles } from "./profile/startup";
import { readUserProfiles } from "./profile/user-files";
import { startServer } from "./server";
import { createUpdateChecker, followUpdateSetting } from "./update/check";
import { APP_VERSION } from "./version";

/** Spec §9.8: the release list of this repo. The API hides drafts. */
const UPDATE_FEED_URL =
  "https://api.github.com/repos/atendev/pokemon-memory-reader/releases?per_page=100";

const RELEASES_URL =
  "https://github.com/atendev/pokemon-memory-reader/releases";

/** Spec §9.7: a graceful shutdown that takes longer than this logs the hung step and exits 1. */
const SHUTDOWN_MS = 2000;

function isLoopback(host: string): boolean {
  return (
    host === "localhost" ||
    host === "::1" ||
    host === "[::1]" ||
    host.startsWith("127.")
  );
}

function openInBrowser(url: string): void {
  const [command, args]: [string, string[]] =
    process.platform === "win32"
      ? ["cmd", ["/c", "start", "", url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // The URL is already printed, so a missing opener costs nothing.
  }
}

/** After a fatal startup error on Windows, a double-clicked console would close before the message can be read (spec §9.7). */
async function exitAfterFatal(code: number): Promise<never> {
  if (
    process.platform === "win32" &&
    process.stdin.isTTY &&
    process.stdout.isTTY
  ) {
    console.error("Press Enter to close");
    await new Promise<void>((resolve) =>
      process.stdin.once("data", () => resolve()),
    );
  }
  process.exit(code);
}

async function run(
  options: Extract<Command, { kind: "run" }>["options"],
): Promise<void> {
  const log = consoleLog(options.debug);
  const paths = resolvePaths({
    platform: process.platform,
    env: process.env,
    dataDirFlag: options.dataDir,
  });
  const dataFolder = paths.dataFolder;

  console.log(`Pokemon Memory Reader ${versionLine()}`);
  try {
    await ensureDataFolder(dataFolder);
  } catch (error) {
    console.error(
      `Cannot write to the data folder ${dataFolder}: ${(error as Error).message}`,
    );
    return exitAfterFatal(1);
  }
  console.log(`Data folder: ${dataFolder}`);

  const file = await readConfigFile(paths.configFile);
  logConfigIssues(paths.configFile, file.issues, log);
  console.log(
    file.exists
      ? `Config file: ${paths.configFile}`
      : `Config file: ${paths.configFile} (not created yet, using defaults)`,
  );
  const config = resolveConfig(file, options, paths);
  const settings = config.applied();

  const profiles = loadStartupProfiles(
    {
      builtin: builtinProfiles,
      user: await readUserProfiles(paths.profilesFolder, log),
    },
    log,
  );
  if (!profiles.ok) {
    console.error(profiles.message);
    return exitAfterFatal(1);
  }
  const registry = profiles.registry;
  console.log(
    `Profiles: ${registry
      .all()
      .map((profile) => profile.id)
      .join(", ")}`,
  );

  // A host the script can't carry must not stop the program.
  const warnUnwritten = (
    made: Partial<Record<BridgeName, string>>,
    endpoints: Readonly<Record<BridgeName, BridgeEndpoint>>,
  ): void => {
    for (const name of BRIDGE_NAMES)
      if (made[name] === undefined)
        log.warn(
          `the ${BRIDGE_LABELS[name]} bridge can't be written for the host ${endpoints[name].host}`,
        );
  };
  let bridges = await generateBridges(settings.adapters);
  warnUnwritten(bridges, settings.adapters);
  await installBridges(dataFolder, bridges, log);

  const icons = createIconService({
    paths,
    registry,
    settings: () => config.applied().icons,
    log,
  });
  await icons.pruneCache();

  const adapterDeps = { clock: systemClock, log };
  const selector = createSelector({
    create: (id) =>
      id === "retroarch"
        ? createRetroArchAdapter(
            config.applied().adapters.retroarch,
            adapterDeps,
          )
        : createBridgeAdapter(id, config.applied().adapters[id], adapterDeps),
    endpoint: (id) => config.applied().adapters[id],
    scripted: BRIDGE_NAMES,
    pin: settings.adapter,
    clock: systemClock,
    log,
  });

  // The tests and the smoke run set this so no request leaves the machine.
  const updateAllowed = process.env.PMR_UPDATE_CHECK !== "off";
  const update = createUpdateChecker({
    current: APP_VERSION,
    enabled: settings.updateCheck && updateAllowed,
    feedUrl: UPDATE_FEED_URL,
    releasesUrl: RELEASES_URL,
    fetch: (url, init) => fetch(url, init),
    clock: systemClock,
    log,
    onNewer: (latest) =>
      console.log(`Update available: ${latest.version} ${latest.url}`),
  });
  const support = assumeSupported(process.env.PMR_ASSUME_SUPPORTED);
  if (support.unknown.length > 0)
    log.warn(
      `PMR_ASSUME_SUPPORTED names no data format: ${support.unknown.join(", ")}`,
    );
  if (support.assumed.length > 0)
    log.warn(
      `serving unsupported data formats (PMR_ASSUME_SUPPORTED): ${support.assumed.join(", ")}`,
    );
  const picks = await openPickStore(join(dataFolder, "manual-picks.json"), log);

  let server: ReturnType<typeof startServer>;
  try {
    server = startServer({
      adapter: selector.adapter,
      selector,
      registry,
      host: settings.host,
      port: settings.port,
      pollHz: settings.pollHz,
      bridges: () => bridges,
      icons,
      picks,
      supported: support.flags,
      viewer,
      config,
      update,
      about: {
        version: APP_VERSION,
        target: buildTarget(),
        commit: buildCommit(),
        versionLine: versionLine(),
        protocol: PROTOCOL,
        lgpl: LGPL_COMPONENTS,
        notices: await loadNotices(),
      },
      debug: options.debug,
      log,
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "EADDRINUSE") {
      console.error(
        `Port ${settings.port} on ${settings.host} is already in use. Pass --port <n> to pick another. A second emulator needs its own port.`,
      );
    } else {
      console.error(
        `Cannot listen on ${settings.host}, port ${settings.port}: ${(error as Error).message}. If this machine doesn't have that address, fix "host" in ${paths.configFile} or pass --host 127.0.0.1.`,
      );
    }
    update.close();
    await selector.close();
    return exitAfterFatal(1);
  }

  const { local: url, network } = viewerUrls(server.host, server.port);
  if (!isLoopback(settings.host)) {
    console.warn(
      "Warning: the API and viewer are reachable by anyone on this network. Settings stay writable only from this machine.",
    );
  }
  console.log(`Viewer: ${url}`);
  for (const address of network) console.log(`On your network: ${address}`);
  for (const name of BRIDGE_NAMES) {
    if (bridges[name] === undefined) continue;
    console.log(
      `${BRIDGE_LABELS[name]} bridge: ${join(dataFolder, "bridges", `${name}.lua`)} or ${url}/bridges/${name}.lua`,
    );
  }
  if (settings.openBrowser) openInBrowser(url);
  // The server is listening, so the check never delays startup.
  update.start();

  // One regeneration at a time, so two quick endpoint edits land in order.
  let regenerating: Promise<void> = Promise.resolve();
  const regenerateBridges = (
    endpoints: Readonly<Record<BridgeName, BridgeEndpoint>>,
  ): Promise<void> => {
    regenerating = regenerating.then(async () => {
      try {
        const made = await generateBridges(endpoints);
        warnUnwritten(made, endpoints);
        const changed = BRIDGE_NAMES.filter(
          (name) => made[name] !== undefined && made[name] !== bridges[name],
        );
        if (changed.length === 0) return;
        // A bridge that can't be written for its new host keeps the old script.
        const next = { ...bridges, ...made };
        // Installed before served, so whoever sees the new script finds the same one on disk.
        await installBridges(dataFolder, next, log);
        bridges = next;
        for (const name of changed)
          log.info(
            `regenerated the ${BRIDGE_LABELS[name]} bridge for its new endpoint`,
            { ...endpoints[name] },
          );
      } catch (error) {
        // The old scripts stay served.
        log.warn("could not regenerate the bridges", { error });
      }
    });
    return regenerating;
  };

  config.onLive((live, changed) => {
    if (changed.includes("pollHz")) server.setPollHz(live.pollHz);
    if (changed.includes("adapter")) selector.setPin(live.adapter);
    if (changed.includes("adapters")) {
      selector.refreshEndpoints();
      void regenerateBridges(live.adapters);
    }
  });

  followUpdateSetting(config, update, updateAllowed);

  let stopping = false;
  const shutdown = async () => {
    // A second signal inside the window exits at once (spec §9.7).
    if (stopping) process.exit(130);
    stopping = true;
    let step = "the server";
    const timer = setTimeout(() => {
      log.error(`shutdown hung while stopping ${step}`);
      process.exit(1);
    }, SHUTDOWN_MS);
    try {
      update.close();
      await server.stop();
      step = "the adapters";
      await selector.close();
    } catch (error) {
      log.error(`shutdown failed while stopping ${step}`, { error });
      process.exit(1);
    }
    clearTimeout(timer);
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

const command = parseArgs(process.argv.slice(2));
switch (command.kind) {
  case "help":
    console.log(USAGE);
    process.exit(0);
    break;
  case "version":
    console.log(versionLine());
    process.exit(0);
    break;
  case "error":
    console.error(`${command.message}\n\n${USAGE}`);
    process.exit(2);
    break;
  case "run":
    await run(command.options);
    break;
}
