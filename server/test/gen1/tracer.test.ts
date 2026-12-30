import { afterEach, expect, test } from "bun:test";
import { Party, StatusResource } from "@pokemon-memory-reader/api/schemas";
import type { Domain } from "@pokemon-memory-reader/internal/memory";
import { createBridgeAdapter } from "../../src/adapter/bridge/adapter";
import { systemClock } from "../../src/clock";
import { silentLog } from "../../src/log";
import { builtinProfiles } from "../../src/profile/builtin";
import { loadProfiles } from "../../src/profile/registry";
import { startServer } from "../../src/server";
import { FakeBridge } from "../bridge/fake-bridge";
import { serve } from "../support/emerald-memory";
import { ALL_SUPPORTED } from "../support/supported";
import { CHARMANDER, partyBytes } from "./encode";

const { registry } = loadProfiles({ builtin: builtinProfiles, user: [] });

const running: (() => unknown)[] = [];
afterEach(async () => {
  for (const stop of running.splice(0).reverse()) await stop();
});

/** Synthetic Red US memory: the cartridge header and the party in WRAM. */
function redMemory(): Record<Domain, Uint8Array> {
  const rom = new Uint8Array(0x200);
  rom.set(new TextEncoder().encode("POKEMON RED"), 0x134);
  rom.set([0x91, 0xe6], 0x14e);
  const wram = new Uint8Array(0x2000);
  const party = partyBytes([CHARMANDER]);
  wram.set(party.count, 0x1163);
  wram.set(party.mons, 0x116b);
  wram.set(party.otNames, 0x1273);
  wram.set(party.nicknames, 0x12b5);
  return {
    rom,
    wram,
    ewram: new Uint8Array(0),
    iwram: new Uint8Array(0),
    hram: new Uint8Array(0x7f),
    sram: new Uint8Array(0x8000),
  };
}

test.each([
  ["exact", "9f7fdd53"],
  ["header", null],
])(
  "a synthetic Red game identifies (%s) and /api/v2/party returns it",
  async (match, crc32) => {
    const memory = redMemory();
    const bridge = new FakeBridge();
    bridge.start();
    bridge.game = null;
    bridge.onRead = (read, socket) =>
      bridge.reply(socket, read.id, serve(memory, read.ranges));
    const adapter = createBridgeAdapter(
      "mgba",
      { host: "127.0.0.1", port: bridge.port },
      { clock: systemClock, log: silentLog },
      { baseBackoffMs: 10, maxBackoffMs: 20 },
    );
    adapter.setMode("live");
    const server = startServer({
      supported: ALL_SUPPORTED,
      adapter,
      registry,
      port: 0,
      pollHz: 60,
      log: silentLog,
    });
    running.push(
      () => bridge.stop(),
      () => adapter.close(),
      () => server.stop(),
    );
    const url = `http://127.0.0.1:${server.port}/api/v2`;
    const status = async () =>
      StatusResource.parse(await (await fetch(`${url}/status`)).json());
    const until = async (state: string) => {
      const deadline = Date.now() + 3000;
      while ((await status()).state !== state) {
        if (Date.now() > deadline) throw new Error(`never reached ${state}`);
        await new Promise((r) => setTimeout(r, 10));
      }
    };

    await until("no_game");
    bridge.sendGame({
      platform: "gb",
      romName: "POKEMON RED",
      crc32,
      sha1: null,
      domains: { rom: 1048576, wram: 8192, hram: 127, sram: 32768 },
    });
    await until("game");

    expect((await status()).game).toMatchObject({
      profileId: "red-us-1.0",
      generation: 1,
      dataFormat: "gen1",
      match,
      signature: null,
    });
    const response = await fetch(`${url}/party`);
    expect(response.status).toBe(200);
    expect(Party.parse(await response.json()).pokemon).toMatchObject([
      {
        species: { id: 176, dex: 4, name: "CHARMANDER" },
        nickname: "BLAZE",
        level: 5,
        hp: 19,
        maxHp: 20,
      },
    ]);
  },
);
