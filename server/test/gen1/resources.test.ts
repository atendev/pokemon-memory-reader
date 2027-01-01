import { describe, expect, test } from "bun:test";
import { Bag, Battle, Boxes, Player } from "@pokemon-memory-reader/api/schemas";
import { Bytes } from "../../src/format/bytes";
import type { Regions } from "../../src/format/regions";
import { bindGame } from "../../src/format/registry";
import type { ClearTick, Result } from "../../src/format/types";
import {
  type BattleTick,
  battleTracker,
} from "../../src/resource/battle-tracker";
import { serve } from "../support/emerald-memory";
import { ALL_SUPPORTED } from "../support/supported";
import { battleMon, boxBytes, CHARMANDER } from "./encode";
import {
  type Memory,
  put,
  RATTATA,
  red,
  redMemory,
  writeTrainerBattle,
  writeWildBattle,
} from "./memory";

const bound = bindGame(red, ALL_SUPPORTED);
const { player, bag, boxes, battle } = bound;
if (!player || !bag || !boxes || !battle)
  throw new Error("a Gen 1 decoder is missing");
const { result } = battle;
if (!result) throw new Error("the result decoder is missing");

function run<T>(
  memory: Memory,
  part: {
    regions: Regions;
    decode(slices: Record<string, Bytes>): Result<T>;
  },
  without: string[] = [],
): Result<T> {
  const slices: Record<string, Bytes> = {};
  for (const [name, region] of Object.entries(part.regions)) {
    if (region.kind !== "static") throw new Error("Gen 1 regions are static");
    if (without.includes(name)) continue;
    slices[name] = new Bytes(
      serve(memory, [{ ...region.at, length: region.length }]),
    );
  }
  return part.decode(slices);
}

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.reason);
  return result.value;
}

const changed = (change: (memory: Memory) => void): Memory => {
  const memory = redMemory();
  change(memory);
  return memory;
};

describe("Gen 1 player", () => {
  test("fills the shared shape", () => {
    expect(Player.parse(value(run(redMemory(), player)))).toEqual({
      name: "ASH",
      trainerId: 54321,
      secretId: null,
      money: 12345,
      badges: [
        "Boulder",
        "Cascade",
        "Thunder",
        "Rainbow",
        "Soul",
        "Marsh",
        "Volcano",
        "Earth",
      ].map((name, id) => ({ id, name, obtained: id === 0 || id === 2 })),
      location: {
        mapGroup: null,
        mapNumber: 1,
        x: 7,
        y: 9,
        section: { id: 1, name: "VIRIDIAN CITY" },
      },
      playTime: { hours: 12, minutes: 34, seconds: 56, frames: 7 },
    });
  });

  test("a frame counter caught at 60 reads as 59", () => {
    const rolling = changed((m) => put(m, "wPlayTimeFrames", [60]));
    expect(value(run(rolling, player)).playTime.frames).toBe(59);
  });

  test.each([
    ["minutes", "wPlayTimeMinutes"],
    ["seconds", "wPlayTimeSeconds"],
  ] as const)("%s caught at 60 read as 59", (unit, symbol) => {
    const rolling = changed((m) => put(m, symbol, [60]));
    expect(value(run(rolling, player)).playTime[unit]).toBe(59);
  });

  test("a map the town map doesn't know has no section", () => {
    const memory = changed((m) => put(m, "wCurMap", [255]));
    expect(value(run(memory, player)).location.section).toBeNull();
  });

  test.each([
    ["money", "wPlayerMoney", [0xab, 0, 0]],
    ["play time", "wPlayTimeMinutes", [61]],
  ] as const)("bad %s fails", (_, name, bytes) => {
    const memory = changed((m) => put(m, name, [...bytes]));
    expect(run(memory, player).ok).toBe(false);
  });

  test("the zeroed memory at the title screen has an empty name", () => {
    const memory = changed((m) => put(m, "wPlayerName", Array(11).fill(0)));
    expect(value(run(memory, player)).name).toBe("");
  });
});

describe("Gen 1 bag", () => {
  test("lists only the counted pairs, TMs and HMs named", () => {
    expect(Bag.parse(value(run(redMemory(), bag)))).toEqual({
      pockets: [
        {
          id: "items",
          capacity: 20,
          items: [
            { item: { id: 4, name: "POKé BALL" }, quantity: 5 },
            { item: { id: 196, name: "HM01" }, quantity: 1 },
          ],
        },
      ],
    });
  });

  test("a count above 20 fails", () => {
    const memory = changed((m) => put(m, "wNumBagItems", [21]));
    expect(run(memory, bag).ok).toBe(false);
  });
});

describe("Gen 1 boxes", () => {
  const species = (result: ReturnType<typeof Boxes.parse>, box: number) =>
    result.boxes[box]?.slots.map((mon) => mon?.species.name ?? null);

  test("the current box comes from WRAM and the others from SRAM", () => {
    const result = Boxes.parse(value(run(redMemory(), boxes)));
    expect(result.currentBox).toBe(1);
    expect(result.boxes).toHaveLength(12);
    expect(result.boxes.every((box) => box.readable)).toBe(true);
    expect(species(result, 1)?.slice(0, 3)).toEqual([
      "RATTATA",
      "CHARMANDER",
      null,
    ]);
    expect(species(result, 11)?.[0]).toBe("RATTATA");
    expect(result.boxes[0]?.slots).toEqual(Array(20).fill(null));
    expect(result.boxes[0]).toMatchObject({
      name: null,
      wallpaper: null,
      corruptSlots: [],
    });
    expect(result.boxes[1]?.slots[1]).toMatchObject({
      nickname: "BLAZE",
      ot: { name: "RED", id: CHARMANDER.otId },
      level: 5,
      hp: 19,
      maxHp: null,
      stats: null,
    });
  });

  test("Gen 1 boxes store PP, so it is always a number", () => {
    const moves = Boxes.parse(value(run(redMemory(), boxes))).boxes.flatMap(
      (box) => box.slots.flatMap((mon) => mon?.moves ?? []),
    );
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every((move) => typeof move.pp === "number")).toBe(true);
  });

  test("a saved box that can't be read is unreadable on its own", () => {
    const result = Boxes.parse(value(run(redMemory(), boxes, saved)));
    expect(result.boxes.filter((box) => box.readable)).toHaveLength(1);
    expect(result.boxes[0]).toMatchObject({ readable: false, slots: [] });
    expect(species(result, 1)?.[0]).toBe("RATTATA");
  });

  const current = (bytes: Uint8Array) =>
    Boxes.parse(
      value(
        run(
          changed((m) => put(m, "wBoxCount", bytes)),
          boxes,
        ),
      ),
    );

  test("a mon left past the count is not read", () => {
    // A withdrawal moves the later mons up and leaves the last one's bytes.
    const bytes = boxBytes([RATTATA, CHARMANDER, CHARMANDER]);
    bytes[0] = 2;
    const box = current(bytes).boxes[1];
    expect(box?.slots.filter((mon) => mon !== null)).toHaveLength(2);
    expect(box?.slots[2]).toBeNull();
    expect(box?.corruptSlots).toEqual([]);
  });

  test("a count of 0 is an empty box", () => {
    const bytes = boxBytes([RATTATA]);
    bytes[0] = 0;
    expect(current(bytes).boxes[1]).toMatchObject({
      readable: true,
      slots: Array(20).fill(null),
      corruptSlots: [],
    });
  });

  test("a count of 20 fills the box", () => {
    const box = current(boxBytes(Array(20).fill(RATTATA))).boxes[1];
    expect(box?.slots.filter((mon) => mon !== null)).toHaveLength(20);
  });

  test("a count of 21 makes only that box unreadable", () => {
    const bytes = boxBytes([RATTATA]);
    bytes[0] = 21;
    const result = current(bytes);
    expect(result.currentBox).toBe(1);
    expect(result.boxes[1]).toMatchObject({
      readable: false,
      slots: [],
      corruptSlots: [],
    });
    expect(result.boxes.filter((box) => box.readable)).toHaveLength(11);
  });

  test("a species with no Dex number below the count is a corrupt slot", () => {
    const box = current(
      boxBytes([RATTATA, { ...RATTATA, species: 0 }, RATTATA]),
    ).boxes[1];
    expect(box?.slots[1]).toBeNull();
    expect(box?.slots[2]).not.toBeNull();
    expect(box?.corruptSlots).toEqual([1]);
  });

  const saved = Array.from({ length: 12 }, (_, i) => `box${i}`);

  test.each([
    ["junk in SRAM", []],
    ["no SRAM", saved],
  ])(
    "before the first box change, with %s, saved boxes are empty",
    (_, without) => {
      const memory = changed((m) => {
        put(m, "wCurrentBoxNum", [1]);
        put(m, "sBox1", new Uint8Array(1122).fill(0xff));
      });
      const result = Boxes.parse(value(run(memory, boxes, without)));
      expect(result.currentBox).toBe(1);
      expect(species(result, 1)?.[0]).toBe("RATTATA");
      for (const box of result.boxes.filter((b) => b.index !== 1))
        expect(box).toMatchObject({
          readable: true,
          slots: Array(20).fill(null),
          corruptSlots: [],
        });
    },
  );

  test("a current box number past the last box makes every box unreadable", () => {
    const memory = changed((m) => put(m, "wCurrentBoxNum", [12]));
    const result = Boxes.parse(value(run(memory, boxes)));
    expect(result).toEqual(Boxes.parse(boxes.unreadable()));
    expect(result.currentBox).toBeNull();
    expect(result.boxes.some((box) => box.readable)).toBe(false);
  });
});

describe("Gen 1 battle", () => {
  const tick = (memory: Memory): BattleTick =>
    value(run<BattleTick>(memory, battle.frame));
  const active = (memory: Memory) => {
    const step = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    const result = Battle.parse(step.value);
    if (!result.active) throw new Error("not active");
    return result;
  };
  const invalid = (memory: Memory) => {
    const result = tick(memory);
    return result.flag === "set" && !result.frame.ok;
  };
  const trainerBattle = (change: (memory: Memory) => void = () => {}) =>
    changed((memory) => {
      writeTrainerBattle(memory);
      change(memory);
    });

  test("a trainer battle fills the shared shape", () => {
    const result = active(trainerBattle());
    expect(result).toMatchObject({
      kind: "trainer",
      format: "single",
      modes: [],
      turn: null,
      field: {
        weather: null,
        terrain: null,
        sides: {
          player: { reflect: true, lightScreen: false, spikes: null },
          opponent: { reflect: false, lightScreen: true, safeguard: null },
        },
      },
      opponent: {
        trainers: [
          {
            id: 1,
            classId: 34,
            className: null,
            name: "BROCK",
            prizeMoney: null,
            items: null,
          },
        ],
      },
    });
    expect(result.player.active[0]).toMatchObject({
      partySlot: 0,
      species: { name: "CHARMANDER" },
      statStages: { atk: 1, def: 0, spe: -1, spa: 6, spd: 6, acc: -6 },
    });
    // The poison status with the battle's toxic bit.
    expect(result.opponent.active[0]).toMatchObject({
      partySlot: 1,
      hp: 7,
      status: "toxic",
    });
    expect(result.opponent.party).toMatchObject([
      { partySlot: 0, nickname: null, ot: null, revealed: false },
      {
        partySlot: 1,
        nickname: "RATTATA",
        ot: null,
        hp: 7,
        status: "toxic",
        revealed: true,
      },
    ]);
  });

  test("a wild mon is built from the battle struct", () => {
    const result = active(changed(writeWildBattle));
    expect(result.kind).toBe("wild");
    expect(result.opponent.trainers).toEqual([]);
    expect(result.opponent.party).toMatchObject([
      {
        species: { id: RATTATA.species, dex: 19, name: "RATTATA" },
        nickname: "RATTATA",
        level: 4,
        ivs: { atk: 9, def: 8, spe: 8, spa: 8 },
        evs: null,
        ot: null,
        revealed: true,
      },
    ]);
  });

  test("the old man, Safari and Pikachu battles send out no player mon", () => {
    const memory = changed((m) => {
      writeWildBattle(m);
      put(m, "wBattleType", [1]);
    });
    expect(active(memory).player.active).toEqual([]);
  });

  test.each([
    ["an opponent species of 0", "wEnemyMon", [0]],
    ["no opponent party", "wEnemyPartyCount", [0]],
    ["7 opponent mons", "wEnemyPartyCount", [7]],
  ] as const)("%s is not a valid frame", (_, name, bytes) => {
    expect(invalid(trainerBattle((m) => put(m, name, [...bytes])))).toBe(true);
  });

  test("a trainer who has sent nothing out yet is not a valid frame", () => {
    expect(invalid(trainerBattle((m) => put(m, "wEnemyMon", [0xff], 3)))).toBe(
      true,
    );
  });

  test.each([
    ["the player's", "wBattleMon"],
    ["the opponent's", "wEnemyMon"],
  ] as const)("%s mon left from the last battle holds it back", (_, name) => {
    const memory = trainerBattle((m) => put(m, name, [CHARMANDER.species + 1]));
    const step = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    expect(step.value).toEqual({ active: false, lastBattle: null });
  });

  /** The tick the loop feeds the tracker once the flag stops reading set. */
  const ending = (memory: Memory): BattleTick => {
    const probe = value(run(memory, battle.probe));
    if (probe.flag === "clear") return value(run<ClearTick>(memory, result));
    if (probe.flag === "ended") return probe;
    throw new Error("the battle still runs");
  };

  test.each([
    ["a win", 0, 0, "won"],
    ["a loss", 0, 1, "lost"],
    ["a draw", 0, 2, "drew"],
    ["the end marker", 0xff, 0, "lost"],
  ] as const)("%s ends a trainer battle", (_, flag, stored, outcome) => {
    const memory = trainerBattle();
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    put(memory, "wIsInBattle", [flag]);
    put(memory, "wBattleResult", [stored]);
    const last = battleTracker.step(first.state, ending(memory), 1000);
    expect(Battle.parse(last.value)).toMatchObject({
      active: false,
      lastBattle: { battleId: 1, outcome, kind: "trainer" },
    });
  });

  test.each([
    ["a knockout", 0, 0, "won"],
    ["the mon fled", 0, 5, "unknown"],
    ["a run or a catch", 2, 5, "unknown"],
    ["a loss", 1, 5, "lost"],
  ] as const)("a wild battle: %s", (_, stored, hp, outcome) => {
    const memory = changed(writeWildBattle);
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    put(memory, "wIsInBattle", [0]);
    put(memory, "wBattleResult", [stored]);
    put(memory, "wEnemyMon", [RATTATA.species, 0, hp]);
    const last = battleTracker.step(first.state, ending(memory), 1000);
    expect(last.value).toMatchObject({ lastBattle: { outcome, kind: "wild" } });
  });

  test.each([
    ["wild", writeWildBattle],
    ["trainer", writeTrainerBattle],
  ] as const)("a soft reset in a %s battle is not a win", (_, write) => {
    const memory = changed(write);
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    put(memory, "wIsInBattle", [0]);
    put(memory, "wBattleResult", [0]);
    put(memory, "wEnemyMon", [...new Uint8Array(29)]);
    const last = battleTracker.step(first.state, ending(memory), 1000);
    expect(last.value).toMatchObject({ lastBattle: { outcome: "unknown" } });
  });

  /** The wild mon after Transform: the player's species, types, moves, stats and DVs. */
  const transform = (memory: Memory, hp: number) => {
    // Transform leaves the level and max HP alone.
    const [, ...copied] = CHARMANDER.stats;
    const copy = battleMon({
      ...CHARMANDER,
      dvs: 0xaaaa,
      level: RATTATA.level,
      stats: [RATTATA.stats[0], ...copied],
    });
    new DataView(copy.buffer).setUint16(1, hp);
    put(memory, "wEnemyMon", [...copy]);
    put(memory, "wEnemyBattleStatus3", [0x08]);
  };
  const wildParty = (step: { value: unknown }) => {
    const parsed = Battle.parse(step.value);
    if (!parsed.active) throw new Error("not active");
    return parsed.opponent.party;
  };

  test("a transformed wild mon keeps its own record in the party", () => {
    const memory = changed(writeWildBattle);
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    const [before] = wildParty(first);
    transform(memory, 7);
    const second = battleTracker.step(first.state, tick(memory), 100);
    const third = battleTracker.step(second.state, tick(memory), 200);
    expect(wildParty(third)).toEqual([{ ...before, hp: 7 } as never]);
    put(memory, "wIsInBattle", [0]);
    const last = battleTracker.step(third.state, ending(memory), 1000);
    expect(last.value).toMatchObject({
      lastBattle: { opponentParty: [{ species: { name: "RATTATA" }, hp: 7 }] },
    });
  });

  test("a mon already transformed on attach keeps its own species", () => {
    const memory = changed(writeWildBattle);
    transform(memory, 7);
    const result = active(memory);
    expect(result.opponent.active[0]?.species.name).toBe("CHARMANDER");
    expect(result.opponent.party[0]).toMatchObject({
      species: { name: "RATTATA" },
      types: null,
      stats: null,
    });
  });

  test("a new wild battle doesn't take the last one's record", () => {
    const memory = changed(writeWildBattle);
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    transform(memory, 7);
    put(memory, "wEnemyMonSpecies2", [CHARMANDER.species]);
    const next = battleTracker.step(first.state, tick(memory), 100);
    expect(wildParty(next)[0]?.species.name).toBe("CHARMANDER");
  });
});
