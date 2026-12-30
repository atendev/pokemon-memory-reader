import { describe, expect, test } from "bun:test";
import { Bag, Boxes, Party, Player } from "@pokemon-memory-reader/api/schemas";
import { Bytes } from "../../src/format/bytes";
import { cfruDecoder } from "../../src/format/cfru";
import type { Region } from "../../src/format/regions";
import { bindGame, declaredRegions } from "../../src/format/registry";
import type { DecodeContext, Result } from "../../src/format/types";
import firered from "../../src/profile/builtin/firered-us-1.0.json";
import radicalRed from "../../src/profile/builtin/radical-red-4.1.json";
import { loadProfiles } from "../../src/profile/registry";
import type { Profile } from "../../src/profile/schema";
import { referenceData } from "../../src/reference";
import { encodeText } from "../gen3/encode";
import { boxMon, partyMon } from "./encode";

const profile = loadProfiles({
  builtin: [firered, radicalRed],
  user: [],
}).registry.get("radical-red-4.1");
if (profile?.dataFormat !== "cfru") throw new Error("Radical Red missing");
const reference = referenceData("cfru", "en");
if (!reference) throw new Error("reference data missing");
const ctx: DecodeContext<Profile<"cfru">> = {
  profile,
  charmap: reference.charmap,
  moveData: reference.moveData,
  speciesData: {
    ...reference.speciesData,
    info: () => ({
      genderRatio: 31,
      growthRate: 3,
      abilities: [65, 66],
      hiddenAbility: 67,
      types: [12, 0x17],
    }),
  },
  mapSection: () => null,
  tmhmItems: [],
  names: {
    ...reference.names,
    items: reference.items("firered-leafgreen"),
    locations: reference.locations("firered-leafgreen"),
  },
};

const value = <T>(result: Result<T>): T => {
  if (!result.ok) throw new Error(result.reason);
  return result.value;
};
/** Zeroed bytes for each declared region, with the given ones written over them. */
function slices(
  regions: Readonly<Record<string, Region>>,
  set: Readonly<
    Record<string, ReadonlyArray<readonly [number, ArrayLike<number>]>>
  >,
): Record<string, Bytes> {
  return Object.fromEntries(
    Object.entries(regions).map(([name, { length }]) => {
      const bytes = new Uint8Array(length);
      for (const [at, data] of set[name] ?? []) bytes.set(data, at);
      return [name, new Bytes(bytes)];
    }),
  );
}
const le = (number: number, length: number) =>
  Array.from({ length }, (_, i) => Math.floor(number / 256 ** i) % 256);

const { party, player, bag, boxes, battle } = cfruDecoder;
if (!party || !player || !bag || !boxes || !battle?.trainers)
  throw new Error("CFRU decoder is incomplete");
const trainers = battle.trainers;

describe("party", () => {
  const decode = (mon: Uint8Array) =>
    value(
      party.decode(
        slices(party.regions(profile), {
          count: [[0, [1]]],
          party: [[0, mon]],
        }) as never,
        ctx,
      ),
    );

  test("reads the plain record", () => {
    const result = decode(
      partyMon({ species: 277, heldItem: 13, moves: [33, 52], pp: [35, 25] }),
    );
    expect(Party.safeParse(result).success).toBe(true);
    expect(result.pokemon[0]).toMatchObject({
      species: { id: 277 },
      nickname: "LEAFY",
      level: 9,
      hp: 20,
      maxHp: 27,
      types: ["grass", "fairy"],
      heldItem: { id: 13 },
      ball: { id: 4 },
      ability: { id: 65 },
      moves: [
        { id: 33, pp: 35 },
        { id: 52, pp: 25 },
      ],
    });
  });

  test.each([
    [{ personality: 0x109 }, 66],
    [{ hiddenAbility: true }, 67],
  ])("picks the ability for %o", (spec, id) => {
    expect(
      decode(partyMon({ species: 1, ...spec })).pokemon[0]?.ability?.id,
    ).toBe(id);
  });

  test("gives no ball for a type with no known item", () => {
    expect(
      decode(partyMon({ species: 1, ball: 12 })).pokemon[0]?.ball,
    ).toBeNull();
  });
});

describe("boxes", () => {
  const named = (text: string) => encodeText(text, 9);
  const decode = (currentBox: number) =>
    value(
      boxes.decode(
        slices(boxes.regions(profile), {
          storage: [
            [0, [currentBox]],
            [4, boxMon({ species: 1, moves: [1003, 52, 33, 10] })],
            [4 + 58, boxMon({ species: 1, badEgg: true })],
            [0x8344, named("FIRST")],
            [0x8344 - 9, named("FIFTEEN")],
            [0x83c2, [5]],
            [0x8128, [7]],
          ],
          extra: [[0, boxMon({ species: 2 })]],
          block1: [[30 * 58, boxMon({ species: 3 })]],
          block2: [[0, boxMon({ species: 4 })]],
        }) as never,
        ctx,
      ),
    );

  test("reads 25 boxes from four runs", () => {
    const result = decode(19);
    expect(Boxes.safeParse(result).success).toBe(true);
    expect(result.currentBox).toBe(19);
    expect(result.boxes).toHaveLength(25);
    const at = (box: number) => result.boxes[box]?.slots[0]?.species.id;
    expect([at(0), at(19), at(23), at(24)]).toEqual([1, 2, 3, 4]);
    expect(result.boxes[0]).toMatchObject({
      name: "FIRST",
      wallpaper: 5,
      corruptSlots: [1],
    });
    expect(result.boxes[14]).toMatchObject({ name: "FIFTEEN", wallpaper: 7 });
  });

  test("stores no PP, but keeps max PP and the four packed moves", () => {
    const moves = decode(0).boxes[0]?.slots[0]?.moves;
    expect(moves?.map((move) => move.id)).toEqual([1003, 52, 33, 10]);
    expect(moves?.every((move) => move.pp === null)).toBe(true);
    expect(moves?.[2]?.maxPp).toBe(35);
  });

  test("a current box of 25 makes every box unreadable", () => {
    expect(decode(25).boxes.every((box) => !box.readable)).toBe(true);
  });

  test("reads the fixed run and the save block tails", () => {
    const regions = boxes.regions(profile);
    expect(regions.extra).toMatchObject({ length: 3 * 1740 });
    expect(Object.values(regions).reduce((n, r) => n + r.length, 0)).toBe(
      44_184,
    );
  });
});

describe("player and bag", () => {
  test("player uses the Gen 3 block", () => {
    const result = value(
      player.decode(
        slices(player.regions(profile), {
          identity: [[0, encodeText("RED", 7)]],
          money: [[0, le((3000 ^ 0x1234_5678) >>> 0, 4)]],
          key: [[0, le(0x1234_5678, 4)]],
        }) as never,
        ctx,
      ),
    );
    expect(Player.safeParse(result).success).toBe(true);
    expect(result).toMatchObject({ name: "RED", money: 3000 });
  });

  test("bag pockets sit back to back from the first slot", () => {
    expect(profile.bag.pocketCapacities).toEqual([450, 75, 50, 128, 75]);
    const regions = bag.regions(profile);
    const offsets = ["items", "keyItems", "balls", "tmhm", "berries"].map(
      (name) => {
        const at = regions[name]?.at;
        return at && "offset" in at ? at.offset : null;
      },
    );
    expect(offsets).toEqual([0x3bb20, 0x3c228, 0x3c354, 0x3c41c, 0x3c61c]);
  });

  test("quantities are XORed with the save key", () => {
    const result = value(
      bag.decode(
        slices(bag.regions(profile), {
          items: [[0, [...le(13, 2), ...le(5 ^ 0x5678, 2)]]],
          key: [[0, le(0x1234_5678, 4)]],
        }) as never,
        ctx,
      ),
    );
    expect(Bag.safeParse(result).success).toBe(true);
    expect(result.pockets[0]?.items).toMatchObject([
      { item: { id: 13 }, quantity: 5 },
    ]);
  });
});

describe("battle", () => {
  const battleMon = (personality: number) => {
    const bytes = new Uint8Array(0x58);
    bytes.set(le(1, 2), 0x00);
    bytes.set(le(33, 2), 0x0c);
    bytes.set([12, 0x17], 0x21);
    bytes[0x24] = 30;
    bytes.set(le(20, 2), 0x28);
    bytes.set(le(personality, 4), 0x48);
    return bytes;
  };
  const decode = (
    over: {
      flags?: number;
      weather?: number;
      terrain?: number;
      spikes?: number;
    } = {},
  ) => {
    const tick = value(
      battle.frame.decode(
        slices(battle.frame.regions(profile), {
          flag: [[0, [2]]],
          typeFlags: [[0, le(over.flags ?? 0x8, 4)]],
          mons: [
            [0, battleMon(0x108)],
            [0x58, battleMon(0x108)],
          ],
          playerParty: [[0, partyMon({ species: 1 })]],
          enemyParty: [
            [0, partyMon({ species: 1 })],
            [300, partyMon({ species: 2 })],
          ],
          opponentA: [[0, le(5, 2)]],
          opponentB: [[0, le(0x397, 2)]],
          weather: [[0, le(over.weather ?? 0, 2)]],
          terrain: [[0, [over.terrain ?? 0]]],
          sideStatuses: [[0, le(0x10, 2)]],
          sideTimers: [[10, [over.spikes ?? 0]]],
        }) as never,
        ctx,
      ),
    );
    if (tick.flag !== "set" || !tick.frame.ok) throw new Error("no frame");
    return tick.frame.value;
  };

  test("reads a trainer battle", () => {
    const frame = decode({ terrain: 2, spikes: 0b1110 });
    expect(frame).toMatchObject({
      kind: "trainer",
      format: "single",
      field: { weather: "none", terrain: "grassy" },
    });
    expect(frame.field.sides.player.spikes).toBe(2);
    expect(frame.opponent.trainers.map((t) => t.id)).toEqual([5]);
    expect(frame.opponent.active[0]).toMatchObject({
      types: ["grass", "fairy"],
      moves: [{ id: 33, pp: 30 }],
    });
  });

  test("reads trainer B under the two-opponents bit, and no table row for a frontier trainer", () => {
    const frame = decode({ flags: 0x20_0009 });
    expect(frame.opponent.trainers.map((t) => t.id)).toEqual([5, 0x397]);
    expect(frame.opponent.party.map((mon) => mon.trainer)).toEqual([0, 1]);
    // A count past the frontier IDs, so only the frontier rule leaves trainer B out.
    const roomy = {
      ...profile,
      trainerTables: {
        ...profile.trainerTables,
        trainers: profile.trainerTables.trainers && {
          ...profile.trainerTables.trainers,
          count: 0x400,
        },
      },
    };
    const rom = Object.keys(trainers.rom(roomy, frame));
    expect(rom).toContain("trainer:5");
    expect(rom).not.toContain(`trainer:${0x397}`);

    const entry = new Uint8Array(40);
    entry.set(encodeText("MISTY", 12), 4);
    const filled = trainers.fill(
      frame,
      { ...ctx, profile: roomy },
      { "trainer:5": new Bytes(entry) },
      null,
    );
    expect(filled.opponent.trainers.map((t) => t.name)).toEqual([
      "MISTY",
      null,
    ]);
    expect(
      filled.opponent.party.flatMap((mon) => mon.moves.map((m) => typeof m.pp)),
    ).toEqual(["number", "number"]);
  });

  test("Gen 3's two-opponents bit is the ghost battle here", () => {
    expect(decode({ flags: 0x8008 }).opponent.trainers).toHaveLength(1);
  });

  test("a frontier battle has no trainer tables", () => {
    expect(decode({ flags: 0x108 }).tableDerived).toBe(false);
  });

  test.each([
    [0, "none"],
    [0x8000, "none"],
    [0x1000, "rain"],
    [0x4000, "sandstorm"],
    [0x800, "sun"],
    [0x100, "hail"],
    [0x200, null],
    [0x2000, null],
  ] as const)("weather %d is %p", (raw, expected) => {
    expect(decode({ weather: raw }).field.weather).toBe(expected);
  });

  test("an unknown terrain byte is null", () => {
    expect(decode({ terrain: 5 }).field.terrain).toBeNull();
  });
});

test("a supported CFRU game binds all five resources and fits the bridge caps with boxes on", () => {
  const boxed = { ...radicalRed, features: { boxes: true } };
  const { registry, problems } = loadProfiles({
    builtin: [firered, boxed],
    user: [],
  });
  expect(problems).toEqual([]);
  const loaded = registry.get("radical-red-4.1");
  if (!loaded) throw new Error("Radical Red with boxes missing");
  const game = bindGame(loaded, {
    gen1: false,
    gen2: false,
    gen3: false,
    cfru: true,
  });
  expect([
    game.party,
    game.player,
    game.bag,
    game.boxes,
    game.battle,
  ]).not.toContain(undefined);
  expect(declaredRegions(loaded).boxes.map((part) => part.part)).toEqual([
    "boxes",
  ]);
});
