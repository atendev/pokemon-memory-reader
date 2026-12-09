import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Domain } from "@pokemon-memory-reader/internal/memory";
import { runCapture } from "../../src/fixture/capture-cli";

export const PROFILE = "emerald-us-1.0";

/** A scratch fixtures folder and a `fixture:capture --from-dump` runner over synthetic memory. */
export interface DumpCapture {
  readonly out: string;
  readonly lines: string[];
  /** Runs the capture with `memory`'s RAM domains as the dumps. Returns the exit code. */
  capture(
    memory: Record<Domain, Uint8Array>,
    ...argv: string[]
  ): Promise<number>;
  path(name: string): string;
  cleanup(): void;
}

export function dumpCapture(): DumpCapture {
  const out = mkdtempSync(join(tmpdir(), "fixtures-"));
  const dumps = mkdtempSync(join(tmpdir(), "dumps-"));
  const lines: string[] = [];
  return {
    out,
    lines,
    path: (name) => join(out, PROFILE, name),
    async capture(memory, ...argv) {
      const flags: string[] = [];
      for (const domain of ["ewram", "iwram"] as const) {
        const file = join(dumps, domain);
        writeFileSync(file, memory[domain]);
        flags.push("--from-dump", `${domain}=${file}`);
      }
      return runCapture([PROFILE, ...argv, ...flags], {
        outDir: out,
        print: (line) => lines.push(line),
        endpoints: {
          mgba: { host: "127.0.0.1", port: 1 },
          retroarch: { host: "127.0.0.1", port: 1 },
        },
        pin: "mgba",
        connectTimeoutMs: 200,
      });
    },
    cleanup() {
      rmSync(out, { recursive: true, force: true });
      rmSync(dumps, { recursive: true, force: true });
    },
  };
}
