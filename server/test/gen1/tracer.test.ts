import { afterEach, expect, test } from "bun:test";
import {
  Bag,
  Battle,
  Boxes,
  ErrorBody,
  Party,
  Player,
  StatusResource,
} from "@pokemon-memory-reader/api/schemas";
import { createBridgeAdapter } from "../../src/adapter/bridge/adapter";
import { systemClock } from "../../src/clock";
import { SUPPORTED } from "../../src/format/support";
import { silentLog } from "../../src/log";
import { startServer } from "../../src/server";
import { FakeBridge } from "../bridge/fake-bridge";
import { serve } from "../support/emerald-memory";
import { ALL_SUPPORTED } from "../support/supported";
import {
  type Memory,
  put,
  redMemory,
  registry,
  writeTrainerBattle,
} from "./memory";

const running: (() => unknown)[] = [];
afterEach(async () => {
  for (const stop of running.splice(0).reverse()) await stop();
});

/** A live adapter on a fake bridge serving `memory`, and the server in front of it. */
async function start(
  memory: Memory,
  {
    supported = ALL_SUPPORTED,
    crc32 = "9f7fdd53" as string | null,
    sram = 32768,
  } = {},
) {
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
    supported,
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
    domains: { rom: 1048576, wram: 8192, hram: 127, sram },
  });
  await until("game");

  const get = async (path: string) => {
    const response = await fetch(`${url}${path}`);
    return { status: response.status, body: await response.json() };
  };
  return { status, get };
}

test.each([
  ["exact", "9f7fdd53"],
  ["header", null],
])(
  "a synthetic Red game identifies (%s) and /api/v2/party returns it",
  async (match, crc32) => {
    const { status, get } = await start(redMemory(), { crc32 });

    expect((await status()).game).toMatchObject({
      profileId: "red-us-1.0",
      generation: 1,
      dataFormat: "gen1",
      match,
      signature: null,
    });
    const response = await get("/party");
    expect(response.status).toBe(200);
    expect(Party.parse(response.body).pokemon).toMatchObject([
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

test("/player, /bag, /boxes and /battle answer for a synthetic Red game", async () => {
  const memory = redMemory();
  writeTrainerBattle(memory);
  const { get } = await start(memory);

  for (const [path, schema] of [
    ["/player", Player],
    ["/bag", Bag],
    ["/boxes", Boxes],
    ["/battle", Battle],
  ] as const) {
    const response = await get(path);
    expect(response.status).toBe(200);
    schema.parse(response.body);
  }
  expect((await get("/battle")).body).toMatchObject({ active: true });
});

test("with 8 KB of SRAM only the boxes it holds are readable", async () => {
  const { get } = await start(redMemory(), { sram: 0x2000 });
  const response = await get("/boxes");
  expect(response.status).toBe(200);
  const { boxes } = Boxes.parse(response.body);
  expect(boxes.filter((box) => box.readable).map((box) => box.index)).toEqual([
    1,
  ]);
});

test("Gen 1 is unsupported until real captures lift it", async () => {
  const { get } = await start(redMemory(), { supported: SUPPORTED });
  for (const path of ["/player", "/bag", "/boxes", "/battle"]) {
    const response = await get(path);
    expect(response.status).toBe(503);
    expect(ErrorBody.parse(response.body).error.code).toBe("unsupported");
  }
});

test("a bag that doesn't decode gives no_data", async () => {
  const memory = redMemory();
  put(memory, "wNumBagItems", [21]);
  const { get } = await start(memory);
  const response = await get("/bag");
  expect(response.status).toBe(503);
  expect(ErrorBody.parse(response.body).error.code).toBe("no_data");
});
