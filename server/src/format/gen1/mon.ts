import type { Pokemon, Stats, Type } from "@pokemon-memory-reader/api/schemas";
import { Bytes } from "../bytes";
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

/** The Attack DVs of a mon that is shiny once traded to Gen 2, whose other three DVs are all 10. */
const SHINY_ATK_DVS: ReadonlySet<number> = new Set([
  2, 3, 6, 7, 10, 11, 14, 15,
]);
const SHINY_DV = 10;
/** Each PP Up adds a fifth of base PP, and the game caps that fifth at 7. */
const MAX_PP_UP_BONUS = 7;

const typeOf = (id: number): Type | null => TYPE_BY_ID[id] ?? null;

export function types(ids: readonly number[]): Type[] | null {
  const found = [...new Set(ids)].map(typeOf);
  return found.every((type) => type !== null) ? found : null;
}

export function status(raw: number): Pokemon["status"] {
  if (raw & 0x07) return "sleep";
  if (raw & 0x08) return "poison";
  if (raw & 0x10) return "burn";
  if (raw & 0x20) return "freeze";
  if (raw & 0x40) return "paralysis";
  return "none";
}

/** The Special DV and Stat Experience fill both special stats. The HP DV is each other DV's low bit. */
export function dvs(word: number): Stats {
  const atk = Bytes.bits(word, 12, 4);
  const def = Bytes.bits(word, 8, 4);
  const spe = Bytes.bits(word, 4, 4);
  const special = Bytes.bits(word, 0, 4);
  const hp = (atk % 2) * 8 + (def % 2) * 4 + (spe % 2) * 2 + (special % 2);
  return { hp, atk, def, spa: special, spd: special, spe };
}

/** Shiny once traded to Gen 2 (spec §7.5). */
export const isShiny = (ivs: Stats): boolean =>
  ivs.def === SHINY_DV &&
  ivs.spe === SHINY_DV &&
  ivs.spa === SHINY_DV &&
  SHINY_ATK_DVS.has(ivs.atk);

export const species = (
  id: number,
  ctx: DecodeContext<unknown>,
): Pokemon["species"] => ({
  id,
  dex: ctx.speciesData.dex(id),
  name: ctx.names.species(id),
});

/** The four moves of a party, box or battle struct. Move 0 is an empty slot. */
export function decodeMoves(
  mon: Bytes,
  movesAt: number,
  ppAt: number,
  ctx: DecodeContext<unknown>,
): Pokemon["moves"] {
  const moves: Pokemon["moves"] = [];
  for (let slot = 0; slot < 4; slot++) {
    const id = mon.u8(movesAt + slot);
    if (id === 0) continue;
    const ppByte = mon.u8(ppAt + slot);
    const ppUps = Bytes.bits(ppByte, 6, 2);
    const data = ctx.moveData.move(id);
    moves.push({
      id,
      name: ctx.names.moves(id),
      type: data ? typeOf(data.typeId) : null,
      pp: Bytes.bits(ppByte, 0, 6),
      maxPp: data
        ? data.basePp +
          Math.min(Math.floor(data.basePp / 5), MAX_PP_UP_BONUS) * ppUps
        : null,
      ppUps,
    });
  }
  return moves;
}

/** What the 33-byte box struct and the start of the 44-byte party struct both hold. */
function decodeStored(
  mon: Bytes,
  otName: Bytes,
  nickname: Bytes,
  ctx: DecodeContext<unknown>,
) {
  const ivs = dvs(mon.u16be(PARTY_MON.dvs));
  const special = mon.u16be(PARTY_MON.spcExp);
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
    experience:
      mon.u8(PARTY_MON.experience) * 0x10000 +
      mon.u16be(PARTY_MON.experience + 1),
    friendship: null,
    types: types([mon.u8(PARTY_MON.type1), mon.u8(PARTY_MON.type2)]),
    hp: mon.u16be(PARTY_MON.hp),
    ivs,
    evs: {
      hp: mon.u16be(PARTY_MON.hpExp),
      atk: mon.u16be(PARTY_MON.atkExp),
      def: mon.u16be(PARTY_MON.defExp),
      spa: special,
      spd: special,
      spe: mon.u16be(PARTY_MON.speExp),
    },
    status: status(mon.u8(PARTY_MON.status)),
    ability: null,
    heldItem: null,
    nature: null,
    ball: null,
    pokerus: null,
    moves: decodeMoves(mon, PARTY_MON.moves, PARTY_MON.pp, ctx),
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
