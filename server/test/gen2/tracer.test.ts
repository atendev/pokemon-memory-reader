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
import { CYNDAQUIL, partyBytes } from "./encode";

const { registry } = loadProfiles({ builtin: builtinProfiles, user: [] });

const running: (() => unknown)[] = [];
afterEach(async () => {
  for (const stop of running.splice(0).reverse()) await stop();
});

const GAMES = {
  "crystal-us-1.1": {
    title: "PM_CRYSTAL\0BYTE",
    cgb: 0xc0,
    revision: 1,
    checksum: [0x18, 0xd2],
    party: [0x1cd7, 0x1cd8, 0x1cdf, 0x1dff, 0x1e41],
  },
  "crystal-us-1.0": {
    title: "PM_CRYSTAL\0BYTE",
    cgb: 0xc0,
    revision: 0,
    checksum: [0x12, 0x9f],
    party: [0x1cd7, 0x1cd8, 0x1cdf, 0x1dff, 0x1e41],
  },
  // Silver's profile has no header block, so only its hash identifies it.
  "silver-us-1.0": {
    title: "POKEMON_SLVAAXE",
    cgb: 0x80,
    revision: 0,
    checksum: [0, 0],
    party: [0x1a22, 0x1a23, 0x1a2a, 0x1b4a, 0x1b8c],
  },
  "gold-us-1.0": {
    title: "POKEMON_GLDAAUE",
    cgb: 0x80,
    revision: 0,
    checksum: [0x68, 0x2d],
    party: [0x1a22, 0x1a23, 0x1a2a, 0x1b4a, 0x1b8c],
  },
} as const;
type GameId = keyof typeof GAMES;

/** Synthetic Gen 2 memory: the cartridge header and the party in WRAM bank 1. */
function gameMemory(id: GameId): Record<Domain, Uint8Array> {
  const { title, cgb, revision, checksum, party } = GAMES[id];
  const rom = new Uint8Array(0x200);
  rom.set(new TextEncoder().encode(title), 0x134);
  rom[0x143] = cgb;
  rom[0x14c] = revision;
  rom.set(checksum, 0x14e);
  const wram = new Uint8Array(0x8000);
  const { count, species, mons, otNames, nicknames } = partyBytes([CYNDAQUIL]);
  [count, species, mons, otNames, nicknames].forEach((bytes, i) => {
    wram.set(bytes, party[i]);
  });
  return {
    rom,
    wram,
    ewram: new Uint8Array(0),
    iwram: new Uint8Array(0),
    hram: new Uint8Array(0x7f),
    sram: new Uint8Array(0x8000),
  };
}

test.each<[GameId, string, string | null]>([
  ["crystal-us-1.1", "exact", "3358e30a"],
  ["crystal-us-1.1", "header", null],
  ["gold-us-1.0", "exact", "6bde3c3e"],
  ["gold-us-1.0", "header", null],
  ["crystal-us-1.0", "exact", "ee6f5188"],
  ["crystal-us-1.0", "header", null],
  ["silver-us-1.0", "exact", "8ad48636"],
])(
  "a synthetic %s game identifies (%s) and /api/v2/party returns it",
  async (id, match, crc32) => {
    const memory = gameMemory(id);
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
      romName: GAMES[id].title,
      crc32,
      sha1: null,
      domains: { rom: 1048576, wram: 32768, hram: 127, sram: 32768 },
    });
    await until("game");

    expect((await status()).game).toMatchObject({
      profileId: id,
      generation: 2,
      dataFormat: "gen2",
      match,
      signature: null,
    });
    const response = await fetch(`${url}/party`);
    expect(response.status).toBe(200);
    expect(Party.parse(await response.json()).pokemon).toMatchObject([
      { species: { id: 155, name: "CYNDAQUIL" }, nickname: "BLAZE", level: 5 },
    ]);
  },
);
