import type { Pokemon, Type } from "@pokemon-memory-reader/api/schemas";
import type { Bytes } from "../bytes";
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
import { BOX_LEVEL, PARTY_MON } from "./structs";

/** Gen 1 type IDs. BIRD (0x06) and 0x09-0x13 are unused. */
const TYPE_BY_ID: Readonly<Record<number, Type>> = {
  0: "normal",
  1: "fighting",
  2: "flying",
  3: "poison",
  4: "ground",
  5: "rock",
  7: "bug",
  8: "ghost",
  20: "fire",
  21: "water",
  22: "grass",
  23: "electric",
  24: "psychic",
  25: "ice",
  26: "dragon",
};

export const typeOf = (id: number): Type | null => TYPE_BY_ID[id] ?? null;

/** What the 33-byte box struct and the start of the 44-byte party struct both hold. */
function decodeStored(
  mon: Bytes,
  otName: Bytes,
  nickname: Bytes,
  ctx: DecodeContext<unknown>,
) {
  const ivs = dvs(mon.u16be(PARTY_MON.dvs));
  return {
    species: species(mon.u8(PARTY_MON.species), ctx),
    nickname: ctx.charmap.decode(nickname),
    ot: {
      name: ctx.charmap.decode(otName),
      id: mon.u16be(PARTY_MON.otId),
      secretId: null,
      gender: null,
    },
    isEgg: false,
    eggCycles: null,
    experience: experience(mon, PARTY_MON.experience),
    friendship: null,
    types: types([mon.u8(PARTY_MON.type1), mon.u8(PARTY_MON.type2)], typeOf),
    hp: mon.u16be(PARTY_MON.hp),
    ivs,
    evs: statExperience(mon, PARTY_MON.hpExp),
    status: status(mon.u8(PARTY_MON.status)),
    ability: null,
    heldItem: null,
    nature: null,
    ball: null,
    pokerus: null,
    moves: moves(mon, PARTY_MON.moves, PARTY_MON.pp, ctx, typeOf),
    met: null,
    personality: null,
    language: null,
    shiny: isShiny(ivs),
    gender: null,
    hiddenPower: null,
  };
}

/** One 44-byte party Pokémon with its OT name and nickname buffers. */
export function decodeMon(
  mon: Bytes,
  otName: Bytes,
  nickname: Bytes,
  ctx: DecodeContext<unknown>,
): Pokemon {
  const maxHp = mon.u16be(PARTY_MON.maxHp);
  return {
    ...decodeStored(mon, otName, nickname, ctx),
    level: mon.u8(PARTY_MON.level),
    maxHp,
    stats: {
      hp: maxHp,
      atk: mon.u16be(PARTY_MON.atk),
      def: mon.u16be(PARTY_MON.def),
      spa: mon.u16be(PARTY_MON.spc),
      spd: mon.u16be(PARTY_MON.spc),
      spe: mon.u16be(PARTY_MON.spe),
    },
  };
}

/** One 33-byte box Pokémon. A box stores no stats, so `stats` and `maxHp` are null (spec §7.9). */
export function decodeBoxMon(
  mon: Bytes,
  otName: Bytes,
  nickname: Bytes,
  ctx: DecodeContext<unknown>,
): Pokemon {
  return {
    ...decodeStored(mon, otName, nickname, ctx),
    level: mon.u8(BOX_LEVEL),
    maxHp: null,
    stats: null,
  };
}
