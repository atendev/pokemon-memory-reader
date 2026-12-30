import type { Pokemon, Stats, Type } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import { Bytes } from "../bytes";
import {
  dvs,
  experience,
  isShiny,
  moves,
  species,
  statExperience,
  status,
  types,
} from "../gb/mon";
import type { DecodeContext } from "../types";
import { PARTY_MON } from "./structs";

/** Gen 2 type IDs. BIRD (0x06) and 0x0A-0x12 are unused, and CURSE_TYPE (0x13) is ???. */
const TYPE_BY_ID: Readonly<Record<number, Type>> = {
  0: "normal",
  1: "fighting",
  2: "flying",
  3: "poison",
  4: "ground",
  5: "rock",
  7: "bug",
  8: "ghost",
  9: "steel",
  19: "mystery",
  20: "fire",
  21: "water",
  22: "grass",
  23: "electric",
  24: "psychic",
  25: "ice",
  26: "dragon",
  27: "dark",
};

/** `HiddenPowerDamage` picks one of these, skipping normal, BIRD and the unused IDs. */
const HIDDEN_POWER_TYPES: readonly Type[] = [
  "fighting",
  "flying",
  "poison",
  "ground",
  "rock",
  "bug",
  "ghost",
  "steel",
  "fire",
  "water",
  "grass",
  "electric",
  "psychic",
  "ice",
  "dragon",
  "dark",
];

const GENDERLESS = 255;
const ALWAYS_FEMALE = 254;
const TIMES_OF_DAY = [null, "morning", "day", "night"] as const;
/** Gift and event mons hold one of these in place of a landmark, and no landmark has ID 0. */
const SPECIAL_LOCATIONS: ReadonlySet<number> = new Set([0, 0x7e, 0x7f]);

export const typeOf = (id: number): Type | null => TYPE_BY_ID[id] ?? null;

export const heldItem = (
  id: number,
  ctx: DecodeContext<unknown>,
): Pokemon["heldItem"] => (id === 0 ? null : { id, name: ctx.names.items(id) });

/** `GetGender`: the Attack and Speed DVs form a byte, and a byte at or below the ratio is female. */
export function gender(ratio: number, ivs: Stats): Pokemon["gender"] {
  if (ratio === GENDERLESS) return "genderless";
  if (ratio === 0) return "male";
  if (ratio === ALWAYS_FEMALE) return "female";
  return ivs.atk * 16 + ivs.spe > ratio ? "male" : "female";
}

/** `HiddenPowerDamage`: the type from two DVs' low bits, the power from every DV's high bit. */
export function hiddenPower({
  atk,
  def,
  spe,
  spa,
}: Stats): Pokemon["hiddenPower"] {
  const high = [atk, def, spe, spa].reduce(
    (sum, dv) => sum * 2 + Math.floor(dv / 8),
    0,
  );
  const type = HIDDEN_POWER_TYPES[(atk % 4) * 4 + (def % 4)];
  if (!type) throw new RangeError("hidden power type out of range");
  return { type, power: Math.floor((high * 5 + (spa % 4)) / 2) + 31 };
}

/** The Pokérus byte holds the strain in the high nibble and the days left in the low one. */
function pokerus(byte: number): Pokemon["pokerus"] {
  if (byte === 0) return "none";
  return byte % 16 === 0 ? "cured" : "infected";
}

/**
 * Crystal's two caught-data bytes. Only Crystal writes them, so Gold and Silver report nothing, and
 * so does a mon Crystal never stamped, such as one traded from Gold.
 */
function caughtData(
  mon: Bytes,
  ctx: DecodeContext<Profile<"gen2">>,
): { met: Pokemon["met"]; otGender: "male" | "female" | null } {
  const first = mon.u8(PARTY_MON.caughtTimeLevel);
  const second = mon.u8(PARTY_MON.caughtGenderLocation);
  if (ctx.profile.artVersion !== "crystal" || (first === 0 && second === 0))
    return { met: null, otGender: null };
  const location = Bytes.bits(second, 0, 7);
  return {
    met: {
      location: {
        id: location,
        name: SPECIAL_LOCATIONS.has(location)
          ? null
          : ctx.names.locations(location),
      },
      level: Bytes.bits(first, 0, 6),
      game: null,
      timeOfDay: TIMES_OF_DAY[Bytes.bits(first, 6, 2)] ?? null,
    },
    otGender: Bytes.bits(second, 7, 1) === 1 ? "female" : "male",
  };
}

/** What the 32-byte box struct and the start of the 48-byte party struct both hold. */
function decodeStored(
  mon: Bytes,
  otName: Bytes,
  nickname: Bytes,
  isEgg: boolean,
  ctx: DecodeContext<Profile<"gen2">>,
) {
  const speciesId = mon.u8(PARTY_MON.species);
  const info = ctx.speciesData.info(speciesId);
  const ivs = dvs(mon.u16be(PARTY_MON.dvs));
  const item = mon.u8(PARTY_MON.item);
  const happiness = mon.u8(PARTY_MON.happiness);
  const { met, otGender } = caughtData(mon, ctx);

  return {
    species: species(speciesId, ctx),
    nickname: isEgg ? null : ctx.charmap.decode(nickname),
    ot: {
      name: ctx.charmap.decode(otName),
      id: mon.u16be(PARTY_MON.otId),
      secretId: null,
      gender: otGender,
    },
    isEgg,
    eggCycles: isEgg ? happiness : null,
    level: mon.u8(PARTY_MON.level),
    experience: experience(mon, PARTY_MON.experience),
    friendship: isEgg ? null : happiness,
    types: info ? types(info.types, typeOf) : null,
    ivs,
    evs: statExperience(mon, PARTY_MON.statExp),
    ability: null,
    heldItem: heldItem(item, ctx),
    nature: null,
    ball: null,
    pokerus: pokerus(mon.u8(PARTY_MON.pokerus)),
    moves: moves(mon, PARTY_MON.moves, PARTY_MON.pp, ctx, typeOf),
    met,
    personality: null,
    language: null,
    shiny: isShiny(ivs),
    gender: info ? gender(info.genderRatio, ivs) : null,
    hiddenPower: hiddenPower(ivs),
  };
}

/** One 48-byte party Pokémon with its OT name and nickname buffers. */
export function decodeMon(
  mon: Bytes,
  otName: Bytes,
  nickname: Bytes,
  isEgg: boolean,
  ctx: DecodeContext<Profile<"gen2">>,
): Pokemon {
  const maxHp = mon.u16be(PARTY_MON.maxHp);
  return {
    ...decodeStored(mon, otName, nickname, isEgg, ctx),
    hp: mon.u16be(PARTY_MON.hp),
    maxHp,
    stats: {
      hp: maxHp,
      atk: mon.u16be(PARTY_MON.atk),
      def: mon.u16be(PARTY_MON.def),
      spa: mon.u16be(PARTY_MON.spa),
      spd: mon.u16be(PARTY_MON.spd),
      spe: mon.u16be(PARTY_MON.spe),
    },
    status: status(mon.u8(PARTY_MON.status)),
  };
}

/** One 32-byte box Pokémon. A box stores no HP, stats or status, so they are null (spec §7.9). */
export function decodeBoxMon(
  mon: Bytes,
  otName: Bytes,
  nickname: Bytes,
  isEgg: boolean,
  ctx: DecodeContext<Profile<"gen2">>,
): Pokemon {
  return {
    ...decodeStored(mon, otName, nickname, isEgg, ctx),
    hp: null,
    maxHp: null,
    stats: null,
    status: null,
  };
}
