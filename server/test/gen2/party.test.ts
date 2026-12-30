import { describe, expect, test } from "bun:test";
import { Party } from "@pokemon-memory-reader/api/schemas";
import { Bytes } from "../../src/format/bytes";
import { bindGame } from "../../src/format/registry";
import { builtinProfiles } from "../../src/profile/builtin";
import { loadProfiles } from "../../src/profile/registry";
import { ALL_SUPPORTED } from "../support/supported";
import {
  CYNDAQUIL,
  type Gen2MonSpec,
  type Gen2PartyBytes,
  partyBytes,
} from "./encode";

const { registry } = loadProfiles({ builtin: builtinProfiles, user: [] });

function decode(bytes: Gen2PartyBytes, id = "crystal-us-1.1") {
  const profile = registry.get(id);
  if (!profile) throw new Error(`no ${id}`);
  const { party } = bindGame(profile, ALL_SUPPORTED);
  if (!party) throw new Error("no party decoder");
  return party.decode(
    Object.fromEntries(
      Object.entries(bytes).map(([name, value]) => [name, new Bytes(value)]),
    ),
  );
}

function mon(spec: Gen2MonSpec, id?: string) {
  const result = decode(partyBytes([spec]), id);
  if (!result.ok) throw new Error(result.reason);
  const [first] = Party.parse(result.value).pokemon;
  if (!first) throw new Error("empty party");
  return first;
}

describe("Gen 2 party", () => {
  test("decodes a Crystal mon", () => {
    expect(mon(CYNDAQUIL)).toEqual({
      species: { id: 155, dex: 155, name: "CYNDAQUIL" },
      nickname: "BLAZE",
      ot: { name: "GOLD", id: 54321, secretId: null, gender: "female" },
      isEgg: false,
      eggCycles: null,
      level: 5,
      experience: 70135,
      friendship: 70,
      types: ["fire"],
      hp: 19,
      maxHp: 20,
      stats: { hp: 20, atk: 11, def: 10, spa: 12, spd: 14, spe: 13 },
      ivs: { hp: 0, atk: 2, def: 10, spa: 10, spd: 10, spe: 10 },
      evs: { hp: 1, atk: 2, def: 3, spa: 5, spd: 5, spe: 4 },
      status: "none",
      ability: null,
      heldItem: { id: 173, name: "BERRY" },
      nature: null,
      ball: null,
      pokerus: "none",
      moves: [
        { id: 33, name: "TACKLE", type: "normal", pp: 35, maxPp: 35, ppUps: 0 },
        { id: 43, name: "LEER", type: "normal", pp: 30, maxPp: 36, ppUps: 1 },
      ],
      met: {
        location: { id: 1, name: "NEW BARK TOWN" },
        level: 5,
        game: null,
        timeOfDay: "morning",
      },
      personality: null,
      language: null,
      shiny: true,
      gender: "male",
      hiddenPower: { type: "grass", power: 49 },
    });
  });

  test.each(["gold-us-1.0", "silver-us-1.0"])(
    "%s reports no caught data",
    (id) => {
      const decoded = mon(CYNDAQUIL, id);
      expect(decoded.met).toBeNull();
      expect(decoded.ot?.gender).toBeNull();
    },
  );

  test("a Crystal mon with no caught data has none", () => {
    expect(mon({ ...CYNDAQUIL, caught: [0, 0] }).met).toBeNull();
  });

  test("a gift mon has a location with no name", () => {
    expect(mon({ ...CYNDAQUIL, caught: [0, 0x7e] }).met).toEqual({
      location: { id: 0x7e, name: null },
      level: 0,
      game: null,
      timeOfDay: null,
    });
  });

  test("an egg is marked by the species list and keeps its species", () => {
    expect(mon({ ...CYNDAQUIL, egg: true, happiness: 20 })).toMatchObject({
      species: { id: 155 },
      isEgg: true,
      eggCycles: 20,
      friendship: null,
      nickname: null,
    });
  });

  // Cyndaquil is one eighth female: a ratio byte of 31 against Attack and Speed DVs.
  test.each<[number, "female" | "male"]>([
    [0x10f0, "female"],
    [0x20f0, "male"],
  ])("DVs %i give a %s Cyndaquil", (dvs, gender) => {
    expect(mon({ ...CYNDAQUIL, dvs }).gender).toBe(gender);
  });

  test("Magnemite is genderless", () => {
    expect(mon({ ...CYNDAQUIL, species: 81 })).toMatchObject({
      gender: "genderless",
      types: ["electric", "steel"],
    });
  });

  test.each<[number, "fighting" | "dark", number]>([
    [0x0000, "fighting", 31],
    [0xffff, "dark", 70],
  ])("DVs %i give Hidden Power %s %i", (dvs, type, power) => {
    expect(mon({ ...CYNDAQUIL, dvs }).hiddenPower).toMatchObject({
      type,
      power,
    });
  });

  test.each<[number, "infected" | "cured"]>([
    [0x13, "infected"],
    [0x10, "cured"],
  ])("Pokérus byte %i is %s", (byte, state) => {
    expect(mon({ ...CYNDAQUIL, pokerus: byte }).pokerus).toBe(state);
  });

  test("a count above 6 fails", () => {
    const bytes = { ...partyBytes([CYNDAQUIL]), count: Uint8Array.of(7) };
    expect(decode(bytes).ok).toBeFalse();
  });

  test("a species past 251 inside the count fails", () => {
    expect(decode(partyBytes([{ ...CYNDAQUIL, species: 252 }])).ok).toBeFalse();
  });
});
