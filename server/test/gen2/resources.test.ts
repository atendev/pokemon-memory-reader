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
import { battleMon, boxBytes, CYNDAQUIL } from "./encode";
import {
  crystal,
  crystalMemory,
  type Memory,
  put,
  RATTATA,
  writeTrainerBattle,
  writeWildBattle,
} from "./memory";

const bound = bindGame(crystal, ALL_SUPPORTED);
const { player, bag, boxes, battle } = bound;
if (!player || !bag || !boxes || !battle)
  throw new Error("a Gen 2 decoder is missing");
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
    if (region.kind !== "static") throw new Error("Gen 2 regions are static");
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
  const memory = crystalMemory();
  change(memory);
  return memory;
};

describe("Gen 2 player", () => {
  test("fills the shared shape", () => {
    const result = Player.parse(value(run(crystalMemory(), player)));
    expect(result).toMatchObject({
      name: "KRIS",
      trainerId: 54321,
      secretId: null,
      money: 99999,
      location: {
        mapGroup: 24,
        mapNumber: 4,
        x: 7,
        y: 9,
        section: { id: 1, name: "NEW BARK TOWN" },
      },
      playTime: { hours: 300, minutes: 34, seconds: 56, frames: 7 },
    });
    expect(result.badges).toHaveLength(16);
    expect(result.badges.filter((b) => b.obtained).map((b) => b.name)).toEqual([
      "Zephyr",
      "Plain",
      "Earth",
    ]);
  });

  test("the Storm badge is bit 5, after Mineral", () => {
    const memory = changed((m) => put(m, "wJohtoBadges", [0b0010_0000]));
    const { badges } = value(run(memory, player));
    expect(badges.filter((b) => b.obtained).map((b) => b.name)).toEqual([
      "Storm",
      "Earth",
    ]);
  });

  test("a frame counter caught at 60 reads as 59", () => {
    const rolling = changed((m) => put(m, "wGameTimeFrames", [60]));
    expect(value(run(rolling, player)).playTime.frames).toBe(59);
  });

  test.each([
    ["minutes", "wGameTimeMinutes"],
    ["seconds", "wGameTimeSeconds"],
  ] as const)("%s caught at 60 read as 59", (unit, symbol) => {
    const rolling = changed((m) => put(m, symbol, [60]));
    expect(value(run(rolling, player)).playTime[unit]).toBe(59);
  });

  test("an unknown map has no section, and bad play time fails", () => {
    const unknown = changed((m) => put(m, "wMapGroup", [200]));
    expect(value(run(unknown, player)).location.section).toBeNull();
    const late = changed((m) => put(m, "wGameTimeMinutes", [61]));
    expect(run(late, player).ok).toBe(false);
  });

  test("the zeroed memory at the title screen has no player or box names", () => {
    const memory = changed((m) => {
      put(m, "wPlayerName", Array(11).fill(0));
      put(m, "wBoxNames", Array(14 * 9).fill(0));
    });
    expect(value(run(memory, player)).name).toBe("");
    expect(value(run(memory, boxes)).boxes.map((box) => box.name)).toEqual(
      Array(14).fill(null),
    );
  });
});

describe("Gen 2 bag", () => {
  test("lists four pockets, with TMs and HMs as items", () => {
    const { pockets } = Bag.parse(value(run(crystalMemory(), bag)));
    expect(
      pockets.map((p) => [
        p.id,
        p.capacity,
        p.items.map((i) => [i.item.id, i.quantity]),
      ]),
    ).toEqual([
      ["items", 20, [[0x12, 5]]],
      ["keyItems", 25, [[0x07, 1]]],
      ["balls", 12, [[0x05, 3]]],
      [
        "tmhm",
        57,
        [
          [191, 2],
          [243, 1],
        ],
      ],
    ]);
    expect(pockets[3]?.items.map((i) => i.item.name)).toEqual(["TM01", "HM01"]);
  });

  test.each([
    ["wNumItems", 21],
    ["wNumKeyItems", 26],
    ["wNumBalls", 13],
  ] as const)("%s above capacity fails", (name, count) => {
    const memory = changed((m) => put(m, name, [count]));
    expect(run(memory, bag).ok).toBe(false);
  });
});

describe("Gen 2 boxes", () => {
  const read = (memory: Memory, without: string[] = []) =>
    Boxes.parse(value(run(memory, boxes, without)));
  const saved = Array.from({ length: 14 }, (_, i) => `box${i}`);
  const empty = Array(20).fill(null);

  test("the current box comes from sBox and the others from their copies", () => {
    const result = read(crystalMemory());
    expect(result.currentBox).toBe(1);
    expect(result.boxes).toHaveLength(14);
    expect(result.boxes[0]).toMatchObject({
      name: "BOX",
      wallpaper: null,
      slots: empty,
    });
    expect(result.boxes[13]?.slots[0]?.species.name).toBe("RATTATA");
    expect(result.boxes[1]?.slots[0]).toMatchObject({
      species: { name: "RATTATA" },
      level: 5,
      hp: null,
      maxHp: null,
      stats: null,
      status: null,
    });
    expect(result.boxes[1]?.slots[1]).toMatchObject({
      isEgg: true,
      nickname: null,
    });
  });

  test("the count decides the slots, and a bad species is corrupt", () => {
    const bytes = boxBytes([RATTATA, { ...RATTATA, species: 252 }, RATTATA]);
    bytes[0] = 2;
    const box = read(changed((m) => put(m, "sBox", bytes))).boxes[1];
    expect(box?.slots.filter((mon) => mon !== null)).toHaveLength(1);
    expect(box?.corruptSlots).toEqual([1]);
  });

  test("a count of 21 makes only that box unreadable, keeping its name", () => {
    const bytes = boxBytes([CYNDAQUIL]);
    bytes[0] = 21;
    const result = read(changed((m) => put(m, "sBox", bytes)));
    expect(result.boxes[1]).toMatchObject({ readable: false, name: "BOX" });
    expect(result.boxes.filter((b) => b.readable)).toHaveLength(13);
  });

  test.each([
    ["junk in SRAM", []],
    ["no SRAM", saved],
  ])("before the first save, with %s, saved boxes are empty", (_, without) => {
    const memory = changed((m) => {
      put(m, "wSavedAtLeastOnce", [0]);
      put(m, "sBox1", new Uint8Array(1102).fill(0xff));
    });
    const result = read(memory, without);
    for (const box of result.boxes.filter((b) => b.index !== 1))
      expect(box).toMatchObject({ readable: true, slots: empty });
    expect(result.boxes[1]?.slots[0]).not.toBeNull();
  });

  test("without SRAM only the names and the box number are left", () => {
    const result = read(crystalMemory(), ["current", ...saved]);
    expect(result.currentBox).toBe(1);
    expect(result.boxes.every((b) => !b.readable && b.name === "BOX")).toBe(
      true,
    );
  });

  test("a current box number past the last box makes every box unreadable", () => {
    const result = read(changed((m) => put(m, "wCurBox", [14])));
    expect(result).toEqual(Boxes.parse(boxes.unreadable()));
  });
});

describe("Gen 2 battle", () => {
  const tick = (memory: Memory): BattleTick =>
    value(run<BattleTick>(memory, battle.frame));
  const active = (memory: Memory) => {
    const step = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    const result = Battle.parse(step.value);
    if (!result.active) throw new Error("not active");
    return result;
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
        weather: "sun",
        terrain: null,
        sides: {
          player: { reflect: true, lightScreen: false, spikes: 1 },
          opponent: {
            reflect: false,
            lightScreen: true,
            safeguard: true,
            mist: true,
            spikes: 0,
          },
        },
      },
      opponent: {
        trainers: [
          {
            id: 1,
            classId: 22,
            className: "YOUNGSTER",
            name: null,
            prizeMoney: null,
            items: [{ id: 0x12 }],
          },
        ],
      },
    });
    expect(result.player.active[0]).toMatchObject({
      partySlot: 0,
      species: { name: "CYNDAQUIL" },
      heldItem: { id: 0xad },
      statStages: { atk: 1, def: 0, spe: -1, spa: 6, spd: -6, acc: 0, eva: 2 },
    });
    expect(result.opponent.active[0]).toMatchObject({
      partySlot: 1,
      status: "toxic",
    });
    expect(result.opponent.party).toMatchObject([
      // HP below max counts as sent out already.
      { partySlot: 0, nickname: null, ot: null, revealed: true },
      { partySlot: 1, nickname: "RATTATA", status: "toxic", revealed: true },
    ]);
  });

  test("the rival's buffer is a name, not a class", () => {
    const result = active(
      trainerBattle((m) => put(m, "wOtherTrainerClass", [9])),
    );
    expect(result.opponent.trainers[0]).toMatchObject({
      name: "YOUNGSTER",
      className: null,
    });
  });

  test("a wild mon is built from the battle struct", () => {
    const result = active(changed(writeWildBattle));
    expect(result.kind).toBe("wild");
    expect(result.opponent.trainers).toEqual([]);
    expect(result.opponent.party).toMatchObject([
      {
        species: { id: 19, name: "RATTATA" },
        level: 5,
        ivs: { atk: 9, def: 8, spe: 8, spa: 8 },
        gender: "male",
        shiny: false,
        evs: null,
        ot: null,
        revealed: true,
      },
    ]);
  });

  test("the catching tutorial sends out no player mon", () => {
    const memory = changed((m) => {
      writeWildBattle(m);
      put(m, "wBattleType", [3]);
    });
    expect(active(memory).player.active).toEqual([]);
  });

  test.each([
    ["an opponent species of 0", "wEnemyMon", 0],
    ["no opponent party", "wOTPartyCount", 0],
    ["a trainer who has sent nothing out", "wCurOTMon", 0xff],
    ["the last battle's player mon", "wBattleMon", 1],
    ["the last battle's opponent mon", "wEnemyMon", 1],
  ] as const)("%s holds the battle back", (_, name, byte) => {
    const memory = trainerBattle((m) => put(m, name, [byte]));
    const step = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    expect(step.value).toEqual({ active: false, lastBattle: null });
  });

  /** The tick the loop feeds the tracker once the mode reads clear. */
  const ending = (memory: Memory): BattleTick => {
    expect(value(run(memory, battle.probe)).flag).toBe("clear");
    return value(run<ClearTick>(memory, result));
  };

  test.each([
    ["a win", 0, "won"],
    ["a loss", 1, "lost"],
    ["a draw with the box-full bit", 0x82, "drew"],
  ] as const)("%s ends a trainer battle", (_, stored, outcome) => {
    const memory = trainerBattle();
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    put(memory, "wBattleMode", [0]);
    put(memory, "wBattleResult", [stored]);
    const last = battleTracker.step(first.state, ending(memory), 1000);
    expect(Battle.parse(last.value)).toMatchObject({
      active: false,
      lastBattle: { outcome, kind: "trainer" },
    });
  });

  test.each([
    ["a knockout", 0, 0, "won"],
    ["a catch", 0, 5, "unknown"],
    ["a run", 2, 5, "ran"],
    ["a loss", 1, 5, "lost"],
  ] as const)("a wild battle: %s", (_, stored, hp, outcome) => {
    const memory = changed(writeWildBattle);
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    put(memory, "wBattleMode", [0]);
    put(memory, "wBattleResult", [stored]);
    const enemy = battleMon(RATTATA);
    new DataView(enemy.buffer).setUint16(0x10, hp);
    put(memory, "wEnemyMon", [...enemy]);
    const last = battleTracker.step(first.state, ending(memory), 1000);
    expect(last.value).toMatchObject({ lastBattle: { outcome, kind: "wild" } });
  });

  test.each([
    ["wild", writeWildBattle],
    ["trainer", writeTrainerBattle],
  ] as const)("a soft reset in a %s battle is not a win", (_, write) => {
    const memory = changed(write);
    const first = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    put(memory, "wBattleMode", [0]);
    put(memory, "wBattleResult", [0]);
    put(memory, "wEnemyMon", [...new Uint8Array(32)]);
    const last = battleTracker.step(first.state, ending(memory), 1000);
    expect(last.value).toMatchObject({ lastBattle: { outcome: "unknown" } });
  });

  /** The wild mon after Transform: the player's species, types, moves, stats and DVs. */
  const transform = (memory: Memory, hp: number) => {
    const copy = battleMon({ ...CYNDAQUIL, dvs: 0xaaaa });
    new DataView(copy.buffer).setUint16(0x10, hp);
    put(memory, "wEnemyMon", [...copy]);
    put(memory, "wEnemySubStatus5", [0x08]);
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
    put(memory, "wBattleMode", [0]);
    const last = battleTracker.step(third.state, ending(memory), 1000);
    expect(last.value).toMatchObject({
      lastBattle: { opponentParty: [{ species: { name: "RATTATA" }, hp: 7 }] },
    });
  });

  test("a mon already transformed on attach keeps its own species", () => {
    const memory = changed(writeWildBattle);
    transform(memory, 7);
    const step = battleTracker.step(battleTracker.initial(), tick(memory), 0);
    expect(wildParty(step)[0]).toMatchObject({
      species: { name: "RATTATA" },
      types: ["normal"],
      stats: null,
      gender: null,
      hiddenPower: null,
    });
  });
});
