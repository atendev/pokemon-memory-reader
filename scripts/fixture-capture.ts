import { join } from "node:path";
import { parseArgs } from "../server/src/cli";
import { readConfigFile, resolveConfig } from "../server/src/config";
import { resolvePaths } from "../server/src/data-folder";
import { runCapture } from "../server/src/fixture/capture-cli";

// The emulator endpoints and the pinned adapter come from the app's own config file.
const command = parseArgs([]);
if (command.kind !== "run") throw new Error("no default options");
const paths = resolvePaths({
  platform: process.platform,
  env: process.env,
  dataDirFlag: command.options.dataDir,
});
const settings = resolveConfig(
  await readConfigFile(paths.configFile),
  command.options,
  paths,
).applied();

process.exit(
  await runCapture(process.argv.slice(2), {
    outDir: join(import.meta.dir, "..", "server", "test", "fixtures"),
    print: (line) => console.log(line),
    endpoints: settings.adapters,
    pin: settings.adapter,
  }),
);
