/** What the Gen 1 and Gen 2 Pokémon structs share. */
import type { Pokemon, Stats, Type } from "@pokemon-memory-reader/api/schemas";
import { Bytes } from "../bytes";
import type { DecodeContext } from "../types";

export const PARTY_MAX = 6;
/** Names are 10 characters and a 0x50 terminator. */
export const NAME_LENGTH = 11;

/** The Attack DVs of a shiny mon, whose other three DVs are all 10. */
const SHINY_ATK_DVS: ReadonlySet<number> = new Set([
  2, 3, 6, 7, 10, 11, 14, 15,
]);
const SHINY_DV = 10;
/** Each PP Up adds a fifth of base PP, and the game caps that fifth at 7. */
const MAX_PP_UP_BONUS = 7;

export function status(raw: number): Pokemon["status"] {
  if (raw & 0x07) return "sleep";
  if (raw & 0x08) return "poison";
  if (raw & 0x10) return "burn";
  if (raw & 0x20) return "freeze";
  if (raw & 0x40) return "paralysis";
  return "none";
}

/** The Special DV fills both special stats. The HP DV is each other DV's low bit. */
export function dvs(word: number): Stats {
  const atk = Bytes.bits(word, 12, 4);
  const def = Bytes.bits(word, 8, 4);
  const spe = Bytes.bits(word, 4, 4);
  const special = Bytes.bits(word, 0, 4);
  const hp = (atk % 2) * 8 + (def % 2) * 4 + (spe % 2) * 2 + (special % 2);
  return { hp, atk, def, spa: special, spd: special, spe };
}

export function isShiny(ivs: Stats): boolean {
  return (
    ivs.def === SHINY_DV &&
    ivs.spe === SHINY_DV &&
    ivs.spa === SHINY_DV &&
    SHINY_ATK_DVS.has(ivs.atk)
  );
}

/** Five big-endian words of Stat Experience. Special fills both special stats. */
export function statExperience(mon: Bytes, offset: number): Stats {
  const special = mon.u16be(offset + 8);
  return {
    hp: mon.u16be(offset),
    atk: mon.u16be(offset + 2),
    def: mon.u16be(offset + 4),
    spa: special,
    spd: special,
    spe: mon.u16be(offset + 6),
  };
}

export function experience(mon: Bytes, offset: number): number {
  return mon.u8(offset) * 0x10000 + mon.u16be(offset + 1);
}

export const species = (
  id: number,
  ctx: DecodeContext<unknown>,
): Pokemon["species"] => ({
  id,
  dex: ctx.speciesData.dex(id),
  name: ctx.names.species(id),
});

/** null when any ID is unused. A single-type mon repeats its type in the game's data. */
export function types(
  ids: readonly number[],
  typeOf: (id: number) => Type | null,
): Type[] | null {
  const found = [...new Set(ids)].map(typeOf);
  return found.every((type) => type !== null) ? found : null;
}

/** The filled move slots. A PP byte holds the PP Ups in its top two bits. */
export function moves(
  mon: Bytes,
  movesAt: number,
  ppAt: number,
  ctx: DecodeContext<unknown>,
  typeOf: (id: number) => Type | null,
): Array<Pokemon["moves"][number] & { pp: number }> {
  const found: ReturnType<typeof moves> = [];
  for (let slot = 0; slot < 4; slot++) {
    const id = mon.u8(movesAt + slot);
    if (id === 0) continue;
    const ppByte = mon.u8(ppAt + slot);
    const ppUps = Bytes.bits(ppByte, 6, 2);
    const data = ctx.moveData.move(id);
    found.push({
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
  return found;
}
