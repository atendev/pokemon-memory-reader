import { describe, expect, test } from "bun:test";
import type { BattleOutcome } from "@pokemon-memory-reader/api/types";
import { Bytes } from "../../src/format/bytes";
import { gen3Battle, gen3Outcome } from "../../src/format/gen3/battle";
import type { Regions, Slices } from "../../src/format/regions";
import type { BattleProbe, DecodeContext } from "../../src/format/types";
import emerald from "../../src/profile/builtin/emerald-us-1.0.json";
import { loadProfiles } from "../../src/profile/registry";
import type { Profile } from "../../src/profile/schema";
import { referenceData } from "../../src/reference";
import {
  type BattleTick,
  battleTracker,
} from "../../src/resource/battle-tracker";
import { emeraldMemory, serve, TREECKO } from "../support/emerald-memory";
import {
  type BattleMonSpec,
  type BattleScene,
  emptyEnemySlot,
  endBattle,
  writeBattle,
} from "./battle-encode";

const loaded = loadProfiles({ builtin: [emerald], user: [] });
const profile = loaded.registry.get("emerald-us-1.0");
if (profile?.dataFormat !== "gen3") throw new Error("Emerald profile missing");
const reference = referenceData("gen3", "en");
if (!reference) throw new Error("Gen 3 English reference data missing");

const ctx: DecodeContext<Profile<"gen3">> = {
  profile,
  ...reference,
  mapSection: () => null,
  tmhmItems: [],
  names: {
    ...reference.names,
    items: reference.items("emerald"),
    locations: reference.locations("emerald"),
  },
};

const TACKLE = 33;
const EMBER = 52;
const POOCHYENA = 261;
const ZIGZAGOON = 263;
const DOUBLE = 1 << 0;
const TRAINER = 1 << 3;
const MULTI = 1 << 6;
const IN_GAME_PARTNER = 1 << 22;

/** Reads each region of a decoder part out of synthetic memory, as the read loop would. */
function slicesOf<R extends Regions>(
  memory: ReturnType<typeof emeraldMemory>,
  regions: R,
): Slices<R> {
  const slices: Record<string, Bytes> = {};
  for (const [name, region] of Object.entries(regions)) {
    if (region.kind !== "static") throw new Error("battle regions are static");
    slices[name] = new Bytes(
      serve(memory, [{ ...region.at, length: region.length }]),
    );
  }
  return slices as Slices<R>;
}

const frameOf = (memory: ReturnType<typeof emeraldMemory>) =>
  gen3Battle.frame.decode(
    slicesOf(memory, gen3Battle.frame.regions(profile)),
    ctx,
  );
const probeOf = (memory: ReturnType<typeof emeraldMemory>) =>
  gen3Battle.probe.decode(
    slicesOf(memory, gen3Battle.probe.regions(profile)),
    ctx,
  );

function setFrame(tick: ReturnType<typeof frameOf>) {
  if (!tick.ok) throw new Error(tick.reason);
  const value: BattleTick = tick.value;
  if (value.flag !== "set") throw new Error(`flag ${value.flag}`);
  if (!value.frame.ok) throw new Error(value.frame.reason);
  return value.frame.value;
}

const player: BattleMonSpec = {
  species: 277,
  level: 5,
  hp: 19,
  maxHp: 20,
  stats: { atk: 11, def: 12, spe: 13, spa: 14, spd: 15 },
  moves: [TACKLE, EMBER],
  pp: [30, 12],
  ppBonuses: 0b0100,
  stages: { atk: 8, spe: 3, acc: 12, eva: 0 },
  ability: 65,
  types: [12, 12],
  item: 13,
};
const wild: BattleMonSpec = {
  species: POOCHYENA,
  level: 3,
  hp: 12,
  maxHp: 12,
  moves: [TACKLE],
  pp: [35],
  types: [17, 17],
};

const wildMon = {
  ...TREECKO,
  species: POOCHYENA,
  level: 3,
  nickname: "",
  hp: 12,
  maxHp: 12,
};
const scene = (overrides: Partial<BattleScene> = {}): BattleScene => ({
  typeFlags: 0,
  battlers: [player, wild],
  partyIndexes: [0, 0],
  enemyParty: [wildMon],
  ...overrides,
});

const inBattle = (overrides: Partial<BattleScene> = {}) => {
  const memory = emeraldMemory([TREECKO]);
  writeBattle(memory, scene(overrides));
  return memory;
};

describe("gen3Outcome", () => {
  test.each([
    [1, "won"],
    [2, "lost"],
    [3, "drew"],
    [4, "ran"],
    [5, "ran"],
    [7, "caught"],
    [9, "forfeited"],
  ] as const)("B_OUTCOME %i is %s", (raw, outcome) => {
    expect(gen3Outcome(raw)).toBe(outcome);
  });

  test.each([0, 6, 8, 10, 0x7f])("%i is unknown", (raw) => {
    expect(gen3Outcome(raw)).toBe("unknown");
  });

  test("every raw byte maps through the 0x7f mask", () => {
    const named: Record<number, BattleOutcome> = {
      1: "won",
      2: "lost",
      3: "drew",
      4: "ran",
      5: "ran",
      7: "caught",
      9: "forfeited",
    };
    for (let raw = 0; raw < 256; raw++) {
      expect(gen3Outcome(raw)).toBe(named[raw & 0x7f] ?? "unknown");
    }
  });

  test("the mask drops the high bit", () => {
    expect(gen3Outcome(0x80 | 7)).toBe("caught");
    expect(gen3Outcome(0x80)).toBe("unknown");
  });
});

describe("the in-battle flag", () => {
  test("clear outside a battle, with the outcome byte read beside it", () => {
    const memory = emeraldMemory([TREECKO]);
    expect(probeOf(memory)).toEqual({
      ok: true,
      value: { flag: "clear", outcome: "unknown" },
    });
    endBattle(memory, 1);
    expect(probeOf(memory)).toEqual({
      ok: true,
      value: { flag: "clear", outcome: "won" },
    });
  });

  test("set reads only the flag in the probe, and the frame in the frame read", () => {
    const memory = inBattle();
    expect(probeOf(memory)).toEqual({
      ok: true,
      value: { flag: "set" } satisfies BattleProbe,
    });
    expect(frameOf(memory)).toMatchObject({
      ok: true,
      value: { flag: "set" },
    });
  });

  test("only bit 1 of the byte counts", () => {
    const memory = emeraldMemory([TREECKO]);
    memory.iwram[0x22c0 + 0x439] = 0xfd;
    expect(probeOf(memory)).toMatchObject({ value: { flag: "clear" } });
  });

  test("the frame read with the flag clear gives the outcome and no frame", () => {
    const memory = inBattle();
    endBattle(memory, 2);
    expect(frameOf(memory)).toEqual({
      ok: true,
      value: { flag: "clear", outcome: "lost" },
    });
  });

  test("the profile reads the flag from gMain plus 0x439", () => {
    const { flag } = gen3Battle.probe.regions(profile);
    expect(flag).toMatchObject({
      kind: "static",
      at: { domain: "iwram", offset: 0x22c0 + 0x439 },
      length: 1,
    });
  });
});

describe("a single wild battle", () => {
  const frame = setFrame(frameOf(inBattle()));

  test("is a wild single with no modes, on its first turn", () => {
    expect(frame.kind).toBe("wild");
    expect(frame.format).toBe("single");
    expect(frame.modes).toEqual([]);
    expect(frame.turn).toBe(1);
    expect(frame.player.partner).toBeNull();
    expect(frame.opponent.trainers).toEqual([]);
  });

  test("decodes the player's battler", () => {
    expect(frame.player.active).toHaveLength(1);
    const [mon] = frame.player.active;
    expect(mon).toMatchObject({
      position: 0,
      owner: "player",
      partySlot: 0,
      species: { id: 277 },
      level: 5,
      hp: 19,
      maxHp: 20,
      status: "none",
      stats: { hp: 20, atk: 11, def: 12, spe: 13, spa: 14, spd: 15 },
    });
    expect(mon?.types).toEqual(["grass"]);
    expect(mon?.ability?.id).toBe(65);
    expect(mon?.heldItem?.id).toBe(13);
  });

  test("normalises stat stages to -6 to +6", () => {
    expect(frame.player.active[0]?.statStages).toEqual({
      atk: 2,
      def: 0,
      spa: 0,
      spd: 0,
      spe: -3,
      acc: 6,
      eva: -6,
    });
  });

  test("moves carry PP, and max PP from the PP Up bonuses", () => {
    const moves = frame.player.active[0]?.moves;
    expect(moves?.map((m) => [m.id, m.pp, m.maxPp])).toEqual([
      [TACKLE, 30, 35],
      [EMBER, 12, 30],
    ]);
  });

  test("lists only the wild mon on the field as the opponent party", () => {
    expect(frame.opponent.active).toHaveLength(1);
    expect(frame.opponent.active[0]).toMatchObject({
      position: 1,
      owner: "opponent",
      partySlot: 0,
      species: { id: POOCHYENA },
    });
    expect(frame.opponent.party.map((m) => m.partySlot)).toEqual([0]);
    expect(frame.opponent.party[0]?.species.id).toBe(POOCHYENA);
  });

  test("a wild party of several lists only the active one", () => {
    const memory = inBattle({
      partyIndexes: [0, 1],
      enemyParty: [wildMon, { ...wildMon, species: ZIGZAGOON }],
    });
    const { opponent } = setFrame(frameOf(memory));
    expect(opponent.party.map((m) => m.partySlot)).toEqual([1]);
    expect(opponent.party[0]?.species.id).toBe(ZIGZAGOON);
  });

  test("an empty slot in gBattleMons is skipped", () => {
    const memory = inBattle({ battlers: [undefined, wild] });
    expect(setFrame(frameOf(memory)).player.active).toEqual([]);
  });
});

describe("a double trainer battle", () => {
  const second: BattleMonSpec = { ...wild, species: ZIGZAGOON };
  const ally: BattleMonSpec = { ...player, species: 280 };
  const doubleScene = (overrides: Partial<BattleScene> = {}) =>
    scene({
      typeFlags: TRAINER | DOUBLE,
      battlers: [player, wild, ally, second],
      partyIndexes: [0, 0, 1, 1],
      enemyParty: [wildMon, { ...wildMon, species: ZIGZAGOON }, wildMon],
      ...overrides,
    });
  const build = (overrides: Partial<BattleScene> = {}) => {
    const memory = emeraldMemory([TREECKO, TREECKO]);
    writeBattle(memory, doubleScene(overrides));
    return setFrame(frameOf(memory));
  };

  test("reads two battlers a side, and the whole opponent party", () => {
    const frame = build();
    expect(frame.kind).toBe("trainer");
    expect(frame.format).toBe("double");
    expect(
      frame.player.active.map((b) => [b.position, b.owner, b.partySlot]),
    ).toEqual([
      [0, "player", 0],
      [2, "player", 1],
    ]);
    expect(frame.opponent.active.map((b) => [b.position, b.partySlot])).toEqual(
      [
        [1, 0],
        [3, 1],
      ],
    );
    expect(frame.opponent.party.map((m) => m.partySlot)).toEqual([0, 1, 2]);
  });

  test("a partner's mon is owned by the partner with a null party slot", () => {
    for (const flag of [MULTI, IN_GAME_PARTNER]) {
      const frame = build({ typeFlags: TRAINER | DOUBLE | flag });
      expect(frame.player.active.map((b) => [b.owner, b.partySlot])).toEqual([
        ["player", 0],
        ["partner", null],
      ]);
    }
  });

  test("the real two-opponent flags (DOUBLE | TWO_OPPONENTS | TRAINER) read as a double", () => {
    expect(build({ typeFlags: DOUBLE | (1 << 15) | TRAINER }).format).toBe(
      "double",
    );
  });

  test("a trainer flag without bit 0 is a single", () => {
    expect(build({ typeFlags: TRAINER }).format).toBe("single");
  });
});

describe("the opponent trainers", () => {
  const OPPONENT_A_AT = 0x38bca;
  const OPPONENT_B_AT = 0x38bcc;
  const TWO_OPPONENTS = 1 << 15;
  const ally: BattleMonSpec = { ...player, species: 280 };
  const second: BattleMonSpec = { ...wild, species: ZIGZAGOON };
  const foes = (levels: number[]) =>
    levels.map((level) => ({ ...wildMon, level }));

  const build = (
    typeFlags: number,
    ids: readonly [number, number],
    enemyParty: ReturnType<typeof foes>,
    after?: (memory: ReturnType<typeof emeraldMemory>) => void,
  ) => {
    const memory = emeraldMemory([TREECKO, TREECKO]);
    writeBattle(memory, {
      typeFlags,
      battlers: [player, wild, ally, second],
      partyIndexes: [0, 0, 1, 1],
      enemyParty,
    });
    const view = new DataView(memory.ewram.buffer);
    view.setUint16(OPPONENT_A_AT, ids[0], true);
    view.setUint16(OPPONENT_B_AT, ids[1], true);
    after?.(memory);
    return setFrame(frameOf(memory));
  };

  test("a single trainer battle lists trainer A with every table field null", () => {
    const frame = build(TRAINER, [0x1a2, 0x99], foes([5, 6, 7]));
    expect(frame.opponent.trainers).toEqual([
      {
        id: 0x1a2,
        classId: null,
        className: null,
        name: null,
        prizeMoney: null,
        items: null,
      },
    ]);
    expect(frame.opponent.party.map((mon) => mon.trainer)).toEqual([0, 0, 0]);
    expect(frame.tableDerived).toBeUndefined();
  });

  test("a wild battle lists no trainer and no mon belongs to one", () => {
    const frame = setFrame(frameOf(inBattle()));
    expect(frame.opponent.trainers).toEqual([]);
    expect(frame.opponent.party.map((mon) => mon.trainer)).toEqual([null]);
  });

  test("a two-opponent battle lists A and B, and splits the party at slot 3", () => {
    // Trainer A has 2 mons in slots 0 and 1, slot 2 stays empty, and B fills 3 to 5.
    const frame = build(
      DOUBLE | TWO_OPPONENTS | TRAINER,
      [0x10, 0x20],
      foes([10, 12, 0, 20, 22, 25]),
      ({ ewram }) => {
        emptyEnemySlot(ewram, 2);
      },
    );
    expect(frame.format).toBe("double");
    expect(frame.opponent.trainers.map((t) => t.id)).toEqual([0x10, 0x20]);
    expect(frame.opponent.party.map((m) => [m.partySlot, m.trainer])).toEqual([
      [0, 0],
      [1, 0],
      [3, 1],
      [4, 1],
      [5, 1],
    ]);
  });

  test.each([
    ["link", 1],
    ["Battle Tower", 8],
    ["e-Reader", 11],
    ["Battle Dome", 16],
    ["Battle Palace", 17],
    ["Battle Arena", 18],
    ["Battle Factory", 19],
    ["Battle Pike", 20],
    ["Battle Pyramid", 21],
    ["Tower link multi", 23],
    ["recorded link", 25],
    ["Trainer Hill", 26],
    ["secret base", 27],
  ])("%s marks the frame as having no table-derived fields", (_name, bit) => {
    const frame = build(TRAINER | (1 << bit), [5, 0], foes([5]));
    expect(frame.tableDerived).toBe(false);
  });
});

describe("the turn number", () => {
  test.each([
    [0, 1],
    [1, 2],
    [255, 256],
  ])("battleTurnCounter %i is turn %i", (turnCounter, turn) => {
    expect(setFrame(frameOf(inBattle({ turnCounter }))).turn).toBe(turn);
  });
});

describe("the field", () => {
  const field = (overrides: Partial<BattleScene>) =>
    setFrame(frameOf(inBattle(overrides))).field;

  test.each([
    [0, "none"],
    [0x01, "rain"],
    [0x04, "rain"],
    [0x08, "sandstorm"],
    [0x10, "sandstorm"],
    [0x20, "sun"],
    [0x40, "sun"],
    [0x80, "hail"],
  ] as const)("gBattleWeather %i is %s", (weather, expected) => {
    expect(field({ weather }).weather).toBe(expected);
  });

  test("has no terrain", () => {
    expect(field({}).terrain).toBeNull();
  });

  test("reads each side's screens and spikes", () => {
    const sides = field({
      sideStatuses: [0x1 | 0x20, 0x2 | 0x10 | 0x100],
      spikes: [3, 2],
    }).sides;
    expect(sides.player).toEqual({
      reflect: true,
      lightScreen: false,
      safeguard: true,
      mist: false,
      spikes: 0,
    });
    expect(sides.opponent).toEqual({
      reflect: false,
      lightScreen: true,
      safeguard: false,
      mist: true,
      spikes: 2,
    });
  });

  test("a spikes count with no spikes status reads 0", () => {
    expect(field({ spikes: [0, 3] }).sides.opponent.spikes).toBe(0);
  });
});

describe("battler types", () => {
  test("a dual type reads both, and the struct's types win over the species table", () => {
    const memory = inBattle({
      battlers: [{ ...player, types: [3, 12] }, wild],
    });
    expect(setFrame(frameOf(memory)).player.active[0]?.types).toEqual([
      "poison",
      "grass",
    ]);
  });
});

describe("battler status", () => {
  test("decodes a status condition from status1", () => {
    const memory = inBattle({ battlers: [{ ...player, status1: 0x10 }, wild] });
    expect(setFrame(frameOf(memory)).player.active[0]?.status).toBe("burn");
  });
});

describe("validation", () => {
  const failure = (memory: ReturnType<typeof emeraldMemory>) => {
    const tick = frameOf(memory);
    if (!tick.ok || tick.value.flag !== "set") throw new Error("expected set");
    return tick.value.frame;
  };

  test("the enemy party count is not read, since no battle sets it", () => {
    for (const count of [0, 6, 7]) {
      const memory = inBattle();
      memory.ewram[0x244ea] = count;
      expect(setFrame(frameOf(memory)).opponent.party).toHaveLength(1);
    }
  });

  test("a trainer battle lists the filled slots and none of the cleared ones", () => {
    const memory = inBattle({
      typeFlags: TRAINER,
      enemyParty: [wildMon, wildMon],
    });
    const { party } = setFrame(frameOf(memory)).opponent;
    expect(party.map((mon) => mon.partySlot)).toEqual([0, 1]);
  });

  test("an opponent active species of 0 fails the frame", () => {
    const memory = inBattle({ battlers: [player, { ...wild, species: 0 }] });
    expect(failure(memory)).toMatchObject({
      ok: false,
      reason: "opponent active species is 0",
    });
  });

  test("a corrupt opponent party mon fails the frame, naming the slot", () => {
    const memory = inBattle();
    memory.ewram[0x24744 + 0x1c] = ~(memory.ewram[0x24744 + 0x1c] ?? 0) & 0xff;
    const result = failure(memory);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("slot 0");
  });
});

describe("the first frames of a battle, before gBattleMons is copied", () => {
  const served = (memory: ReturnType<typeof emeraldMemory>) => {
    const tick = frameOf(memory);
    if (!tick.ok) throw new Error(tick.reason);
    return battleTracker.step(battleTracker.initial(), tick.value, 0).value;
  };
  // What the last battle left: its fainted mon against the party the new battle has just built.
  const leftover = (over: Partial<BattleMonSpec>): BattleMonSpec => ({
    ...wild,
    ...over,
  });

  test("a leftover opponent with another personality is held back", () => {
    const battlers = [player, leftover({ personality: 7 })];
    expect(served(inBattle({ battlers }))).toEqual({
      active: false,
      lastBattle: null,
    });
  });

  test("a leftover opponent at another HP is held back, as in a rematch", () => {
    const battlers = [player, leftover({ hp: 0 })];
    expect(served(inBattle({ battlers }))).toMatchObject({ active: false });
  });

  test("a leftover player mon at another HP is held back", () => {
    const battlers = [{ ...player, hp: 0 }, wild];
    expect(served(inBattle({ battlers }))).toMatchObject({ active: false });
  });

  test("a party index past the party is held back, not thrown", () => {
    expect(served(inBattle({ partyIndexes: [6, 0] }))).toMatchObject({
      active: false,
    });
  });

  test("mons that match their party records are served", () => {
    expect(served(inBattle())).toMatchObject({ active: true });
  });

  test("Safari Zone's empty player battler is served", () => {
    expect(served(inBattle({ battlers: [undefined, wild] }))).toMatchObject({
      active: true,
    });
  });

  test("a battle already served keeps updating while party HP lags", () => {
    const first = frameOf(inBattle());
    const later = frameOf(
      inBattle({ battlers: [player, leftover({ hp: 1 })] }),
    );
    if (!first.ok || !later.ok) throw new Error("frame read failed");
    const { state } = battleTracker.step(
      battleTracker.initial(),
      first.value,
      0,
    );
    expect(battleTracker.step(state, later.value, 1).value).toMatchObject({
      opponent: { active: [{ hp: 1 }] },
    });
  });
});

test("max PP takes 20% of the base PP for each PP Up", () => {
  const memory = emeraldMemory([TREECKO]);
  writeBattle(memory, {
    typeFlags: 0,
    battlers: [{ ...player, ppBonuses: 0b0011 }, wild],
    partyIndexes: [0, 0],
    enemyParty: [wildMon],
  });
  const tick = gen3Battle.frame.decode(
    slicesOf(memory, gen3Battle.frame.regions(profile)),
    { ...ctx, moveData: { move: () => ({ typeId: 0, basePp: 8 }) } },
  );
  expect(setFrame(tick).player.active[0]?.moves[0]?.maxPp).toBe(12);
});
