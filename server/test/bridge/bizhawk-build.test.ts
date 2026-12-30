import { describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type BridgeSettings, buildBridge } from "../../../bridges/src/build";
import { DOMAIN_CODES } from "../../src/adapter/bridge/constants";
import {
  decodeJsonBody,
  type GameBody,
  type HelloBody,
} from "../../src/adapter/bridge/messages";
import {
  encodeFrame,
  encodeReadBody,
  type Frame,
  FrameDecoder,
  type Range,
} from "../../src/adapter/bridge/wire";

const STUB = resolve(import.meta.dir, "../../../bridges/test/bizhawk_stub.lua");
const LUA = process.env.LUA_BIN ?? "lua";

const SETTINGS = { host: "127.0.0.1", port: 7427, build: "2.0.0-test" };

/** Runs the generated bizhawk.lua under the stub and returns its output lines. */
async function runBridge(
  ranges: Range[] = [],
  settings: BridgeSettings = SETTINGS,
  env: Record<string, string> = {},
): Promise<string[]> {
  const dir = await mkdtemp(join(tmpdir(), "pmr-bizhawk-"));
  try {
    const path = join(dir, "bizhawk.lua");
    await writeFile(path, await buildBridge("bizhawk", settings));
    const read = encodeFrame(3, 1, encodeReadBody(ranges));
    const proc = Bun.spawn(
      [LUA, STUB, path, Buffer.from(read).toString("hex")],
      { stdout: "pipe", stderr: "pipe", env: { ...process.env, ...env } },
    );
    const [out, errText] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
    ]);
    expect(await proc.exited, errText + out).toBe(0);
    return out.trim().split("\n");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** The frames sent before each "step N" line. A frame may arrive in several sends. */
function framesByStep(lines: string[]): Frame[][] {
  const byStep: Frame[][] = [];
  let current: Frame[] = [];
  const decoder = new FrameDecoder();
  for (const line of lines) {
    if (line.startsWith("send ")) {
      current.push(...decoder.push(Buffer.from(line.slice(5), "hex")).frames);
    } else if (line.startsWith("step ")) {
      byStep.push(current);
      current = [];
    }
  }
  return byStep;
}

const json = (frame: Frame | undefined) =>
  decodeJsonBody(frame?.body ?? new Uint8Array());

const expected = (code: number, offset: number, n: number) =>
  Array.from({ length: n }, (_, i) => ((offset + i) * 7 + code) % 256);

describe("the generated bizhawk.lua", () => {
  test("says hello, serves a read and follows ROM changes", async () => {
    const lines = await runBridge([
      { domain: "ewram", offset: 0x40, length: 10000 },
      { domain: "rom", offset: 0xac, length: 4 },
    ]);
    const byStep = framesByStep(lines);
    expect(byStep).toHaveLength(9);
    expect(lines.filter((l) => l.startsWith("bind "))).toEqual([
      "bind tcp4 127.0.0.1 7427",
    ]);
    expect(lines).toContain("reuseaddr");

    expect(byStep[0]?.map((f) => f.kind)).toEqual([1, 2]);
    expect(json(byStep[0]?.[0]) as HelloBody).toEqual({
      bridge: "bizhawk",
      protocol: 1,
      build: "2.0.0-test",
      emulator: { name: "BizHawk", version: "2.11.1" },
    });
    expect(json(byStep[0]?.[1]) as GameBody).toEqual({
      platform: "gba",
      romName: "loop",
      crc32: null,
      sha1: "03636e97190d4f5c3a230748b47484652dd43617",
      domains: { rom: 1048576, ewram: 262144, iwram: 32768 },
    });

    // The reply is larger than one send takes, so it arrives over several turns of the loop.
    const data = byStep.slice(1, 5).flat();
    expect(data.map((f) => [f.kind, f.id])).toEqual([[4, 1]]);
    expect(Array.from(data[0]?.body ?? [])).toEqual([
      ...expected(DOMAIN_CODES.ewram, 0x40, 10000),
      ...expected(DOMAIN_CODES.rom, 0xac, 4),
    ]);

    expect(json(byStep[5]?.[0]) as GameBody).toEqual({
      platform: "gb",
      romName: null,
      crc32: null,
      sha1: "e87856a7be53646bc715354355047937def5ee4c",
      domains: { rom: 32768, wram: 32768, hram: 127 },
    });
    expect(json(byStep[6]?.[0]) as GameBody).toEqual({
      platform: "gb",
      romName: "loop",
      crc32: null,
      sha1: "b9babc33262adf100f2130448b73bfdb784b0d41",
      domains: { rom: 32768, wram: 8192, hram: 127, sram: 8192 },
    });
    expect(json(byStep[7]?.[0]) as GameBody).toMatchObject({
      platform: "other",
      sha1: null,
      domains: {},
    });
    expect(json(byStep[8]?.[0])).toBeNull();

    // Stopping the script frees the port for the next load.
    expect(lines.slice(-2).sort()).toEqual(["closed peer", "closed server"]);
  });

  test("binds an IPv6 host on an IPv6 socket", async () => {
    const lines = await runBridge([], { ...SETTINGS, host: "::1" });
    expect(lines).toContain("bind tcp6 ::1 7427");
  });

  test("a bind that fails is retried every 2 s, and reported with the setting that controls the port", async () => {
    const lines = await runBridge([], SETTINGS, {
      STUB_BIND_FAILURES: "1",
      STUB_TICK: "1",
    });
    expect(lines).toContain(
      "log PMR bridge: bind failed: address already in use (port 7427, adapters.bizhawk.port). Retrying in 2 seconds",
    );
    expect(lines.filter((l) => l.startsWith("bind "))).toHaveLength(2);
  });

  test("without LuaSocket it says what to install and stops", async () => {
    const lines = await runBridge([], SETTINGS, { STUB_NO_SOCKET: "1" });
    expect(lines[0]).toStartWith(
      "log PMR bridge stopped: LuaSocket is missing.",
    );
    expect(lines[0]).toContain(
      "lua54-socket on Arch, lua-socket on Debian and Ubuntu",
    );
    expect(lines.filter((l) => /^(bind|step) /.test(l))).toEqual([]);
  });
});
