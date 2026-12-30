import { afterEach, expect, test } from "bun:test";
import { StatusResource } from "@pokemon-memory-reader/api/schemas";
import type {
  Adapter,
  AdapterState,
  Range,
  ReadOutcome,
} from "../../src/adapter/types";
import { createApp } from "../../src/app/app";
import { silentLog } from "../../src/log";
import { createReadLoop } from "../../src/loop/read-loop";
import { builtinProfiles } from "../../src/profile/builtin";
import { loadProfiles } from "../../src/profile/registry";
import { ManualClock } from "../bridge/manual-clock";
import { syntheticProfile, syntheticRom } from "../support/synthetic-rom";

const { registry } = loadProfiles({
  builtin: builtinProfiles,
  user: [{ path: "synthetic.json", json: syntheticProfile() }],
});

/** A GBA game whose ROM is the synthetic one, identified by its CRC32. */
class SyntheticAdapter implements Adapter {
  readonly id = "mgba";
  readonly limits = { minIntervalMs: 0, mergeGap: 32 };
  readonly rom = syntheticRom().rom;
  /** Resolved to let ROM table reads answer. */
  release: () => void = () => {};
  readonly #held = new Promise<void>((done) => {
    this.release = done;
  });
  readonly state: AdapterState = {
    connection: "connected",
    bridge: null,
    gameEpoch: 1,
    problem: null,
    game: {
      platform: "gba",
      crc32: "00000001",
      sha1: null,
      romName: null,
      domains: { rom: 0x02000000, ewram: 0x40000, iwram: 0x8000 },
    },
  };
  async read(ranges: readonly Range[]): Promise<ReadOutcome> {
    if (ranges.some((r) => r.domain === "rom" && r.offset >= 0x1000))
      await this.#held;
    return {
      kind: "data",
      slices: ranges.map((r) => {
        const out = new Uint8Array(r.length);
        if (r.domain === "rom")
          out.set(this.rom.subarray(r.offset, r.offset + r.length));
        return out;
      }),
    };
  }
  subscribe() {
    return () => {};
  }
  async close() {}
}

const open: { close(): Promise<void> }[] = [];
afterEach(async () => {
  for (const loop of open.splice(0)) await loop.close();
});

const flush = async () => {
  for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 0));
};

test("status stays no_game until a hack's ROM tables have loaded", async () => {
  const clock = new ManualClock();
  const adapter = new SyntheticAdapter();
  const loop = createReadLoop({
    adapter,
    registry,
    pollHz: 20,
    clock,
    log: silentLog,
  });
  open.push(loop);
  const app = createApp({ resources: loop });
  const status = async () =>
    StatusResource.parse(await (await app.request("/api/v2/status")).json());
  const tick = async () => {
    clock.advance(50);
    await flush();
  };

  await tick();
  expect((await status()).state).toBe("no_game");
  adapter.release();
  await tick();
  const loaded = await status();
  expect(loaded.state).toBe("game");
  expect(loaded.game).toMatchObject({
    profileId: "synthetic-hack",
    names: { species: "rom", locations: "rom" },
    speciesData: { info: "rom" },
    moveData: "rom",
  });
});
