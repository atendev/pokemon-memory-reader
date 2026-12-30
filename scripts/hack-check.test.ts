import { afterAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  OFFSETS,
  romHex,
  SPECIES,
  syntheticRom,
} from "../server/test/support/synthetic-rom";
import { parseFailures, parseLedger } from "./generate-profiles/evidence";
import {
  releaseGateProblems,
  type ShippedProfile,
} from "./generate-profiles/gate";
import { romEnvName, run } from "./test-local";

const dir = mkdtempSync(join(tmpdir(), "hack-check-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const { rom } = syntheticRom();
const sha1 = createHash("sha1").update(rom).digest("hex");
const romPath = join(dir, "hack.gba");
writeFileSync(romPath, rom);

const base: ShippedProfile = {
  id: "base",
  name: "Base",
  kind: "official",
  identify: {
    sha1: [],
    crc32: [],
    signature: [{ address: "0x080001bc", bytes: "cc033208" }],
  },
};
const hack: ShippedProfile = {
  id: "my-hack",
  name: "My Hack",
  kind: "hack",
  extends: "base",
  dataFormat: "cfru",
  identify: { sha1: [sha1], crc32: [] },
  nameTables: { abilities: { count: 8 } },
  speciesData: { info: { base: romHex(OFFSETS.info), count: SPECIES } },
};

async function record(profiles: ShippedProfile[]) {
  const ledgerPath = join(dir, "ledger.json");
  const failuresPath = join(dir, "failures.json");
  writeFileSync(ledgerPath, "[]\n");
  writeFileSync(failuresPath, "[]\n");
  const lines: string[] = [];
  const code = await run(
    ["--record"],
    {
      profiles,
      env: { [romEnvName("my-hack")]: romPath },
      ledgerPath,
      failuresPath,
      now: new Date("2026-12-30T12:00:00Z"),
    },
    (line) => lines.push(line),
  );
  return {
    code,
    lines,
    ledger: parseLedger(readFileSync(ledgerPath, "utf8")),
    failures: parseFailures(readFileSync(failuresPath, "utf8")),
  };
}

const gate = (ledger: ReturnType<typeof parseLedger>) =>
  releaseGateProblems([hack], ledger, [], [], "");

describe("the hack check", () => {
  test("a passing ROM writes a hack row that satisfies the release gate", async () => {
    expect(gate([])).toHaveLength(1);
    const { code, ledger } = await record([base, hack]);
    expect(code).toBe(0);
    expect(ledger).toEqual([
      {
        profileId: "my-hack",
        sha1,
        date: "2026-12-30",
        check: "hack",
        base: "base",
      },
    ]);
    expect(gate(ledger)).toEqual([]);
  });

  test("a base signature that passes on the hack fails and blocks it", async () => {
    const passing: ShippedProfile = {
      ...base,
      identify: {
        sha1: [],
        crc32: [],
        signature: [{ address: "0x08000000", bytes: "00000000" }],
      },
    };
    const { code, ledger, failures } = await record([passing, hack]);
    expect(code).toBe(1);
    expect(ledger).toEqual([]);
    expect(failures.map((f) => f.profileId)).toEqual(["my-hack"]);
  });

  test("a hack signature that fails on the hack's own ROM fails", async () => {
    const stale: ShippedProfile = {
      ...hack,
      identify: {
        sha1: [sha1],
        crc32: [],
        signature: [{ address: "0x08000000", bytes: "ffffffff" }],
      },
    };
    const { code, ledger } = await record([base, stale]);
    expect(code).toBe(1);
    expect(ledger).toEqual([]);
  });

  test("a table that doesn't validate fails", async () => {
    const wrong: ShippedProfile = {
      ...hack,
      speciesData: {
        info: { base: romHex(OFFSETS.species), count: SPECIES },
      },
    };
    expect((await record([base, wrong])).code).toBe(1);
  });
});
