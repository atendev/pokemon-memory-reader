import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {
  Adapter,
  AdapterState,
  GameInfo,
  Range,
  ReadOutcome,
} from "../../src/adapter/types";
import { openPickStore, type PickStore } from "../../src/identify/pick-store";
import { silentLog } from "../../src/log";
import { createReadLoop } from "../../src/loop/read-loop";
import emerald from "../../src/profile/builtin/emerald-us-1.0.json";
import firered from "../../src/profile/builtin/firered-us-1.0.json";
import radicalRed from "../../src/profile/builtin/radical-red-4.1.json";
import { loadProfiles } from "../../src/profile/registry";
import { ManualClock } from "../bridge/manual-clock";
import { emeraldMemory, serve, TREECKO } from "../support/emerald-memory";
import { ALL_SUPPORTED } from "../support/supported";

const { registry } = loadProfiles({ builtin: [emerald], user: [] });

const game = (over: Partial<GameInfo> = {}): GameInfo => ({
  platform: "gba",
  crc32: "deadbeef",
  sha1: null,
  romName: "Hack",
  domains: { rom: 0x400, ewram: 0x40000, iwram: 0x8000 },
  ...over,
});

const connected = (current: GameInfo | null, epoch = 1): AdapterState => ({
  connection: "connected",
  bridge: null,
  problem: null,
  game: current,
  gameEpoch: epoch,
});

class Rom implements Adapter {
  readonly id = "mgba";
  readonly limits = { minIntervalMs: 0, mergeGap: 32 };
  memory = emeraldMemory([TREECKO]);
  state: AdapterState;
  #listeners = new Set<(state: AdapterState) => void>();

  constructor(first: GameInfo | null) {
    this.state = connected(first);
  }

  subscribe(listener: (state: AdapterState) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  load(next: GameInfo | null): void {
    this.state = connected(next, this.state.gameEpoch + 1);
    for (const listener of this.#listeners) listener(this.state);
  }

  async read(ranges: readonly Range[]): Promise<ReadOutcome> {
    return {
      kind: "data",
      slices: ranges.map((range) => serve(this.memory, [range])),
    };
  }
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

let folder: string;
let file: string;
const open: { close(): Promise<void> }[] = [];

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "loop-picks-"));
  file = join(folder, "manual-picks.json");
});
afterEach(async () => {
  for (const loop of open.splice(0)) await loop.close();
  await rm(folder, { recursive: true, force: true });
});

async function setup(
  first: GameInfo | null,
  picks?: PickStore,
  revision = 0,
  profiles = registry,
) {
  const adapter = new Rom(first);
  adapter.memory.rom[0xbc] = revision;
  const store = picks ?? (await openPickStore(file, silentLog));
  const loop = createReadLoop({
    supported: ALL_SUPPORTED,
    adapter,
    registry: profiles,
    pollHz: 20,
    clock: new ManualClock(),
    log: silentLog,
    picks: store,
  });
  open.push(loop);
  await flush();
  return { adapter, loop, store };
}

const pickEmerald = { profileId: "emerald-us-1.0", scope: "rom" } as const;

describe("manual picks through the loop", () => {
  test("a ROM nothing matches is unidentified until it is picked, then shows the pick in status", async () => {
    const { loop } = await setup(game());
    expect(loop.status().state).toBe("unidentified");
    const result = await loop.pick(pickEmerald);
    expect(result).toEqual({
      ok: true,
      value: {
        key: "crc32:deadbeef",
        scope: "rom",
        profileId: "emerald-us-1.0",
        saved: true,
        reason: null,
      },
    });
    const status = loop.status();
    expect(status.state).toBe("game");
    expect(status.game).toMatchObject({
      profileId: "emerald-us-1.0",
      match: "manual",
    });
  });

  test("the pick is written to the data folder", async () => {
    const { loop } = await setup(game());
    await loop.pick(pickEmerald);
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual({
      version: 1,
      picks: { "crc32:deadbeef": { profileId: "emerald-us-1.0" } },
    });
  });

  test("a pick survives a restart: a new loop identifies the same ROM as picked", async () => {
    const first = await setup(game());
    await first.loop.pick(pickEmerald);
    await first.loop.close();
    open.length = 0;
    const second = await setup(game());
    expect(second.loop.status().game).toMatchObject({ match: "manual" });
  });

  test("forgetting a pick lands back on unidentified, and the next load stays unidentified", async () => {
    const { loop, adapter } = await setup(game());
    await loop.pick(pickEmerald);
    expect(await loop.forget()).toEqual({ ok: true });
    expect(loop.status().state).toBe("unidentified");
    adapter.load(game());
    await flush();
    expect(loop.status().state).toBe("unidentified");
  });

  test("a base pick covers any modified ROM of that base game", async () => {
    const { loop, adapter } = await setup(game());
    const result = await loop.pick({
      profileId: "emerald-us-1.0",
      scope: "base",
    });
    expect(result).toMatchObject({
      ok: true,
      value: { key: "base:emerald-us-1.0", scope: "base", saved: true },
    });
    adapter.load(game({ crc32: "cafef00d" }));
    await flush();
    expect(loop.status().game).toMatchObject({ match: "manual" });
  });

  test("a pick with no key lasts for the session only and says so", async () => {
    const { loop, adapter } = await setup(
      game({ crc32: null, domains: {}, contentName: null }),
    );
    expect(loop.status().state).toBe("unidentified");
    const result = await loop.pick(pickEmerald);
    expect(result).toMatchObject({
      ok: true,
      value: { key: null, saved: false, reason: "no_key" },
    });
    expect(loop.status().game).toMatchObject({ match: "manual" });
    adapter.load(game({ crc32: null, domains: {}, contentName: null }));
    await flush();
    expect(loop.status().state).toBe("unidentified");
  });

  test("a pick the file refuses still applies and reports write_failed", async () => {
    const refusing: PickStore = {
      lookup: () => null,
      save: () => Promise.resolve(false),
      forget: () => Promise.resolve(false),
    };
    const { loop } = await setup(game(), refusing);
    const result = await loop.pick(pickEmerald);
    expect(result).toMatchObject({
      ok: true,
      value: { key: "crc32:deadbeef", saved: false, reason: "write_failed" },
    });
    expect(loop.status().game).toMatchObject({ match: "manual" });
  });

  test("changing a pick replaces the old entry", async () => {
    const { loop, store } = await setup(game());
    await loop.pick(pickEmerald);
    await loop.pick({ profileId: "emerald-us-1.0", scope: "base" });
    expect(store.lookup(["crc32:deadbeef"])).toBeNull();
    expect(store.lookup(["base:emerald-us-1.0"])).not.toBeNull();
  });

  const two = loadProfiles({
    builtin: [emerald, { ...emerald, id: "other", name: "Other" }],
    user: [],
  }).registry;
  const pickOther = { profileId: "other", scope: "rom" } as const;

  /** A store that loads another ROM while the change it names is being written. */
  const swapping = (
    real: PickStore,
    rom: () => Rom,
    armed: () => boolean,
    saved: boolean,
  ): PickStore => {
    const swap = () => {
      if (armed() && rom().state.game?.crc32 === "deadbeef")
        rom().load(game({ crc32: "bbbbbbbb" }));
    };
    return {
      lookup: (keys) => real.lookup(keys),
      save: async (keys, id) => {
        const ok = saved && (await real.save(keys, id));
        swap();
        return ok;
      },
      forget: async (keys) => {
        const ok = await real.forget(keys);
        swap();
        return ok;
      },
    };
  };

  test("a ROM change while a changed pick is written doesn't save it under the new ROM", async () => {
    const real = await openPickStore(file, silentLog);
    let armed = false;
    let rom: Rom;
    const made = await setup(
      game(),
      swapping(
        real,
        () => rom,
        () => armed,
        true,
      ),
      0,
      two,
    );
    rom = made.adapter;
    await made.loop.pick(pickEmerald);
    armed = true;
    await made.loop.pick(pickOther);
    await flush();
    expect(real.lookup(["crc32:bbbbbbbb"])).toBeNull();
    expect(real.lookup(["crc32:deadbeef"])?.profileId).toBe("other");
  });

  test("a pick that can't be saved isn't applied to a ROM loaded meanwhile", async () => {
    const real = await openPickStore(file, silentLog);
    let rom: Rom;
    const made = await setup(
      game(),
      swapping(
        real,
        () => rom,
        () => true,
        false,
      ),
    );
    rom = made.adapter;
    expect(await made.loop.pick(pickEmerald)).toMatchObject({
      ok: false,
      code: "no_rom",
    });
    await flush();
    expect(made.loop.status().state).toBe("unidentified");
  });

  test("a ROM pick over a base pick keeps the base pick for other ROMs", async () => {
    const real = await openPickStore(file, silentLog);
    await real.save(["base:emerald-us-1.0"], "emerald-us-1.0");
    const { loop } = await setup(game(), real, 0, two);
    expect(loop.status().game).toMatchObject({ profileId: "emerald-us-1.0" });
    await loop.pick(pickOther);
    expect(loop.status().game).toMatchObject({ profileId: "other" });
    expect(real.lookup(["base:emerald-us-1.0"])).not.toBeNull();
  });

  test("a changed pick that can't be saved doesn't forget the old entry", async () => {
    const real = await openPickStore(file, silentLog);
    await real.save(["crc32:deadbeef"], "emerald-us-1.0");
    const { loop } = await setup(game(), {
      lookup: (keys) => real.lookup(keys),
      save: () => Promise.resolve(false),
      forget: (keys) => real.forget(keys),
    });
    await loop.pick({ profileId: "emerald-us-1.0", scope: "base" });
    expect(real.lookup(["crc32:deadbeef"])).not.toBeNull();
  });

  test("a repeated pick of a profile with ROM tables never overlaps a tick's read", async () => {
    const hack = loadProfiles({
      builtin: [emerald, firered, radicalRed],
      user: [],
    }).registry;
    const adapter = new Rom(
      game({ domains: { rom: 0x2000000, ewram: 0x40000, iwram: 0x8000 } }),
    );
    const serveNow = adapter.read.bind(adapter);
    let busy = false;
    let hold: Promise<void> | null = null;
    let overlaps = 0;
    adapter.read = async (ranges) => {
      if (busy) {
        overlaps += 1;
        throw new Error("one read at a time");
      }
      busy = true;
      if (ranges.some((r) => r.domain === "rom" && r.length > 1000)) await hold;
      busy = false;
      return serveNow(ranges);
    };
    const clock = new ManualClock();
    const loop = createReadLoop({
      supported: ALL_SUPPORTED,
      adapter,
      registry: hack,
      pollHz: 20,
      clock,
      log: silentLog,
    });
    open.push(loop);
    await flush();
    const pickHack = { profileId: "radical-red-4.1", scope: "rom" } as const;
    await loop.pick(pickHack);
    await flush();

    let release = () => {};
    hold = new Promise((resolve) => {
      release = resolve;
    });
    const again = loop.pick(pickHack);
    await flush();
    clock.advance(50);
    await flush();
    release();
    expect(await again).toMatchObject({ ok: true });
    expect(overlaps).toBe(0);
  });

  describe("refusals", () => {
    test("no ROM is no_rom, for a pick and a forget", async () => {
      const { loop } = await setup(null);
      expect(await loop.pick(pickEmerald)).toMatchObject({
        ok: false,
        code: "no_rom",
      });
      expect(await loop.forget()).toMatchObject({
        ok: false,
        code: "no_rom",
      });
    });

    test("another platform is no_rom", async () => {
      const { loop } = await setup(game({ platform: "other" }));
      expect(await loop.pick(pickEmerald)).toMatchObject({ code: "no_rom" });
    });

    test("a ROM an exact match already identified is pick_not_allowed", async () => {
      const { loop } = await setup(game({ crc32: "1f1c08fb" }));
      expect(await loop.pick(pickEmerald)).toMatchObject({
        ok: false,
        code: "pick_not_allowed",
      });
    });

    test("a profile that isn't loaded, or is for another platform, is unknown_profile", async () => {
      const { loop } = await setup(game());
      expect(
        await loop.pick({ profileId: "nope", scope: "rom" }),
      ).toMatchObject({ ok: false, code: "unknown_profile" });
      const gb = await setup(game({ platform: "gb" }));
      expect(await gb.loop.pick(pickEmerald)).toMatchObject({
        code: "unknown_profile",
      });
    });

    test("a base pick with no hash is base_pick_not_allowed", async () => {
      const { loop } = await setup(game({ crc32: null }), undefined, 7);
      expect(
        await loop.pick({ profileId: "emerald-us-1.0", scope: "base" }),
      ).toMatchObject({ ok: false, code: "base_pick_not_allowed" });
    });

    test("forgetting with no pick is forget_not_allowed", async () => {
      const { loop } = await setup(game());
      expect(await loop.forget()).toMatchObject({
        ok: false,
        code: "forget_not_allowed",
      });
    });
  });
});

describe("the candidates list", () => {
  const EMERALD = {
    id: "emerald-us-1.0",
    name: "Pokémon Emerald (US 1.0)",
    kind: "official" as const,
    dataFormat: "gen3",
  };

  test("an unidentified ROM lists the profile that fits with its signature result", async () => {
    const { loop } = await setup(game());
    expect(await loop.pickList()).toEqual({
      romKey: "crc32:deadbeef",
      current: null,
      candidates: [
        {
          ...EMERALD,
          headerMatch: true,
          signature: "match",
          baseEligible: true,
        },
      ],
    });
  });

  test("a changed signature word shows as mismatch and rules out a base pick", async () => {
    const { loop, adapter } = await setup(game());
    adapter.memory.rom[0x1bc] = 0;
    const { candidates } = await loop.pickList();
    expect(candidates[0]).toMatchObject({
      headerMatch: true,
      signature: "mismatch",
      baseEligible: false,
    });
  });

  test("a ROM with no hash can't take a base pick", async () => {
    const { loop } = await setup(game({ crc32: null }), undefined, 7);
    const { romKey, candidates } = await loop.pickList();
    expect(romKey).toStartWith("header:");
    expect(candidates[0]).toMatchObject({ baseEligible: false });
  });

  test("an adapter that reads no ROM lists every profile unchecked with no header match", async () => {
    const { loop } = await setup(game({ domains: {} }));
    const { candidates } = await loop.pickList();
    expect(candidates).toEqual([
      {
        ...EMERALD,
        headerMatch: false,
        signature: "unchecked",
        baseEligible: false,
      },
    ]);
  });

  test("a manual pick shows as current and the list stays open for a change", async () => {
    const { loop } = await setup(game());
    await loop.pick(pickEmerald);
    const body = await loop.pickList();
    expect(body.current).toEqual({
      key: "crc32:deadbeef",
      scope: "rom",
      profileId: "emerald-us-1.0",
    });
    expect(body.candidates).toHaveLength(1);
  });

  test("a base pick is current under its base key", async () => {
    const { loop } = await setup(game());
    await loop.pick({ profileId: "emerald-us-1.0", scope: "base" });
    expect((await loop.pickList()).current).toEqual({
      key: "base:emerald-us-1.0",
      scope: "base",
      profileId: "emerald-us-1.0",
    });
  });

  test("a session-only pick has no saved entry, so current is null", async () => {
    const { loop } = await setup(game({ crc32: null, domains: {} }));
    await loop.pick(pickEmerald);
    expect(loop.status().game).toMatchObject({ match: "manual" });
    expect((await loop.pickList()).current).toBeNull();
  });

  test("an automatic match, no ROM and another platform give an empty list", async () => {
    const matched = await setup(game({ crc32: "1f1c08fb" }));
    expect((await matched.loop.pickList()).candidates).toEqual([]);
    const none = await setup(null);
    expect(await none.loop.pickList()).toEqual({
      romKey: null,
      current: null,
      candidates: [],
    });
    const other = await setup(game({ platform: "other" }));
    expect((await other.loop.pickList()).candidates).toEqual([]);
  });

  test("a ROM that keeps changing gives an empty list instead of no answer", async () => {
    // Enough profiles that the signatures take three reads.
    const many = loadProfiles({
      builtin: Array.from({ length: 60 }, (_, i) => ({
        ...emerald,
        id: `hack-${i}`,
        identify: {
          ...emerald.identify,
          sha1: [i.toString(16).padStart(40, "0")],
          crc32: [i.toString(16).padStart(8, "0")],
        },
      })),
      user: [],
    }).registry;
    const { loop, adapter } = await setup(game(), undefined, 7, many);
    const read = adapter.read.bind(adapter);
    let signatureReads = 0;
    adapter.read = async (ranges) => {
      // Changed on the first read, the new ROM is identified before the last one is done.
      if (
        ranges.length > 10 &&
        signatureReads++ % 3 === 0 &&
        signatureReads < 90
      )
        adapter.load(game());
      return read(ranges);
    };
    expect(await loop.pickList()).toEqual({
      romKey: null,
      current: null,
      candidates: [],
    });
    expect(signatureReads).toBeLessThan(15);
  });

  test("a GB ROM gets no GBA profile", async () => {
    const { loop } = await setup(game({ platform: "gb" }));
    expect((await loop.pickList()).candidates).toEqual([]);
  });

  test("the reads go one at a time through the request slot and concurrent calls share them", async () => {
    const { loop, adapter } = await setup(game());
    const real = adapter.read.bind(adapter);
    let inFlight = 0;
    let widest = 0;
    let reads = 0;
    adapter.read = async (ranges) => {
      reads += 1;
      inFlight += 1;
      widest = Math.max(widest, inFlight);
      await new Promise((r) => setTimeout(r, 1));
      inFlight -= 1;
      return real(ranges);
    };
    const [a, b] = await Promise.all([loop.pickList(), loop.pickList()]);
    expect(a).toEqual(b);
    expect(reads).toBe(1);
    expect(widest).toBe(1);
    await loop.pickList();
    expect(reads).toBe(1);
  });

  test("a read that gives nothing shows unchecked and is tried again by the next call", async () => {
    const { loop, adapter } = await setup(game());
    const real = adapter.read.bind(adapter);
    let failing = true;
    adapter.read = (ranges) =>
      failing ? Promise.resolve({ kind: "timeout" }) : real(ranges);
    expect((await loop.pickList()).candidates[0]).toMatchObject({
      signature: "unchecked",
      baseEligible: false,
    });
    failing = false;
    expect((await loop.pickList()).candidates[0]).toMatchObject({
      signature: "match",
      baseEligible: true,
    });
  });
});

describe("the candidates list after a failed read", () => {
  test("a read that throws fails that call and the next one reads again", async () => {
    const { loop, adapter } = await setup(game());
    const real = adapter.read.bind(adapter);
    let throwing = true;
    adapter.read = (ranges) =>
      throwing ? Promise.reject(new Error("boom")) : real(ranges);
    await expect(loop.pickList()).rejects.toThrow("boom");
    throwing = false;
    expect((await loop.pickList()).candidates[0]).toMatchObject({
      signature: "match",
    });
  });
});

describe("an expansion ROM", () => {
  async function expansion() {
    const harness = await setup(null);
    harness.adapter.memory.rom.set(
      new TextEncoder().encode("RHHEXP\x01\x09\x02\x01"),
      0x204,
    );
    harness.adapter.load(game());
    await flush();
    return harness;
  }

  test("stays unidentified and status names its version", async () => {
    const { loop } = await expansion();
    expect(loop.status().state).toBe("unidentified");
    expect(loop.status().rom?.expansion).toEqual({
      version: "1.9.2",
      tagged: true,
    });
  });

  test("takes no pick and offers no candidates", async () => {
    const { loop } = await expansion();
    expect(await loop.pick(pickEmerald)).toMatchObject({
      ok: false,
      code: "expansion_rom",
    });
    expect(await loop.pickList()).toMatchObject({
      romKey: "crc32:deadbeef",
      current: null,
      candidates: [],
    });
    expect(await loop.forget()).toMatchObject({
      code: "forget_not_allowed",
    });
  });
});
