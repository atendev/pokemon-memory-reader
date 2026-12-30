import { describe, expect, test } from "bun:test";
import { Party, type Pokemon } from "@pokemon-memory-reader/api/schemas";
import { Bytes } from "../../src/format/bytes";
import { bindGame } from "../../src/format/registry";
import { builtinProfiles } from "../../src/profile/builtin";
import { loadProfiles } from "../../src/profile/registry";
import { ALL_SUPPORTED } from "../support/supported";
import { CHARMANDER, type Gen1PartyBytes, partyBytes } from "./encode";

const { registry } = loadProfiles({ builtin: builtinProfiles, user: [] });

function decode(bytes: Gen1PartyBytes) {
  const profile = registry.get("red-us-1.0");
  if (!profile) throw new Error("no Red profile");
  const part = bindGame(profile, ALL_SUPPORTED).party;
  if (!part) throw new Error("no Gen 1 party decoder");
  return part.decode({
    count: new Bytes(bytes.count),
    mons: new Bytes(bytes.mons),
    otNames: new Bytes(bytes.otNames),
    nicknames: new Bytes(bytes.nicknames),
  });
}

function only(bytes: Gen1PartyBytes): Pokemon {
  const result = decode(bytes);
  if (!result.ok) throw new Error(result.reason);
  const [mon] = Party.parse(result.value).pokemon;
  if (!mon) throw new Error("empty party");
  return mon;
}

describe("Gen 1 party", () => {
  test("a party Pokémon fills the shared shape", () => {
    expect(only(partyBytes([CHARMANDER]))).toEqual({
      species: { id: 176, dex: 4, name: "CHARMANDER" },
      nickname: "BLAZE",
      ot: { name: "RED", id: 54321, secretId: null, gender: null },
      isEgg: false,
      eggCycles: null,
      level: 5,
      experience: 70135,
      friendship: null,
      types: ["fire"],
      hp: 19,
      maxHp: 20,
      stats: { hp: 20, atk: 11, def: 10, spa: 12, spd: 12, spe: 13 },
      ivs: { hp: 0, atk: 2, def: 10, spa: 10, spd: 10, spe: 10 },
      evs: { hp: 1, atk: 2, def: 3, spa: 5, spd: 5, spe: 4 },
      status: "none",
      ability: null,
      heldItem: null,
      nature: null,
      ball: null,
      pokerus: null,
      moves: [
        {
          id: 10,
          name: "SCRATCH",
          type: "normal",
          pp: 35,
          maxPp: 35,
          ppUps: 0,
        },
        {
          id: 45,
          name: "GROWL",
          type: "normal",
          pp: 40,
          maxPp: 40,
          ppUps: 0,
        },
      ],
      met: null,
      personality: null,
      language: null,
      shiny: true,
      gender: null,
      hiddenPower: null,
    });
  });

  test("PP Ups add at most 7 each", () => {
    const mon = only(
      partyBytes([{ ...CHARMANDER, pp: [0xc0 | 30, 0xc0 | 61, 0, 0] }]),
    );
    expect(mon.moves.map((m) => [m.pp, m.maxPp, m.ppUps])).toEqual([
      [30, 56, 3],
      [61, 61, 3],
    ]);
  });

  test("the HP DV comes from the other DVs' low bits, and low DVs aren't shiny", () => {
    const mon = only(partyBytes([{ ...CHARMANDER, dvs: 0xf7b9 }]));
    expect(mon.ivs).toEqual({
      hp: 0b1111,
      atk: 15,
      def: 7,
      spe: 11,
      spa: 9,
      spd: 9,
    });
    expect(mon.shiny).toBe(false);
  });

  test.each([
    [3, "sleep"],
    [0x08, "poison"],
    [0x10, "burn"],
    [0x20, "freeze"],
    [0x40, "paralysis"],
  ])("status byte %d reads as %s", (raw, expected) => {
    expect(only(partyBytes([{ ...CHARMANDER, status: raw }])).status).toBe(
      expected as Pokemon["status"],
    );
  });

  test("an ID with no Pokédex number keeps its name, and an unused type gives no types", () => {
    const mon = only(
      partyBytes([{ ...CHARMANDER, species: 31, types: [6, 0] }]),
    );
    expect(mon.species).toEqual({ id: 31, dex: null, name: "MISSINGNO." });
    expect(mon.types).toBeNull();
  });

  test("an empty party is empty", () => {
    const result = decode(partyBytes([]));
    expect(result).toEqual({ ok: true, value: { pokemon: [] } });
  });

  test("a count above 6 or an empty species inside the count fails", () => {
    expect(decode({ ...partyBytes([]), count: Uint8Array.of(7) }).ok).toBe(
      false,
    );
    expect(decode({ ...partyBytes([]), count: Uint8Array.of(1) }).ok).toBe(
      false,
    );
  });
});
