import { join } from "node:path";
import { runApprove } from "../server/src/fixture/approve-cli";

// Only the owner runs this. Agents never do (see AGENTS.md).
process.exit(
  await runApprove(process.argv.slice(2), {
    fixturesDir: join(import.meta.dir, "..", "server", "test", "fixtures"),
    print: (line) => console.log(line),
  }),
);
