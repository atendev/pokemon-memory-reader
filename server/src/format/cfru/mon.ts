import type { Pokemon, Type } from "@pokemon-memory-reader/api/schemas";
import { Bytes } from "../bytes";
import {
  buildMon,
  type MonFields,
  type MonRules,
  readEvs,
  typeOf,
  withPartyBlock,
} from "../gen3/mon";
import { ATTACKS, EVS, FLAG, GROWTH, MISC, PARTY_MON } from "../gen3/structs";
import { type DecodeContext, fail, ok, type Result } from "../types";

const FAIRY_TYPE_ID = 0x17;

export const cfruTypeOf = (id: number): Type | null =>
  id === FAIRY_TYPE_ID ? "fairy" : typeOf(id);

/** As CFRU's `GetMonAbility`: the hidden ability when its bit is set, else the slot the personality's low bit picks (spec §5.6). */
const CFRU_RULES: MonRules = {
  typeOf: cfruTypeOf,
  abilityId(info, { ivWord, personality }) {
    if (Bytes.bits(ivWord, 31, 1) && info.hiddenAbility)
      return info.hiddenAbility;
    const [first, second] = info.abilities;
    return (personality & 1) === 0 || second === 0 ? first : second;
  },
};

/**
 * CFRU's `BALL_TYPE_*` order isn't the item order. The first twelve are the Gen 3 balls, numbered
 * from 0, so each is item `type + 1`. Later ball types have item IDs no source confirms for Radical
 * Red, so they give null.
 */
const ballItem = (type: number): number | null =>
  type <= 11 ? type + 1 : null;

/** Where the party record keeps its four 12-byte substructures: in one fixed order, unencrypted. */
const PLAIN = { growth: 0x20, attacks: 0x2c, evs: 0x38, misc: 0x44 } as const;
const SUBSTRUCT_SIZE = 12;
/** CFRU stores the ball in the growth substructure's byte 10. */
const BALL_OFFSET = 10;

/** The 58-byte compressed box record (research 061). It shares the party record's first 0x1C bytes. */
export const BOX_RECORD = {
  size: 0x3a,
  species: 0x1c,
  heldItem: 0x1e,
  experience: 0x20,
  ppBonuses: 0x24,
  friendship: 0x25,
  ball: 0x26,
  moves: 0x27,
  evs: 0x2c,
  pokerus: 0x32,
  metLocation: 0x33,
  origins: 0x34,
  ivs: 0x36,
} as const;
const MOVE_BITS = 10;

type Context = DecodeContext<{ readonly language: string }>;

const isBadEgg = (mon: Bytes) =>
  Bytes.bits(mon.u8(PARTY_MON.flags), FLAG.badEgg, 1) === 1;

const header = (mon: Bytes) => ({
  personality: mon.u32le(PARTY_MON.personality),
  otId: mon.u32le(PARTY_MON.otId),
  language: mon.u8(PARTY_MON.language),
  nickname: mon.sub(PARTY_MON.nickname, PARTY_MON.nicknameLength),
  otName: mon.sub(PARTY_MON.otName, PARTY_MON.otNameLength),
});

/** The stored part of a party-shaped record. There is no checksum, so only a bad egg fails it. */
export function decodeCfruStored(
  mon: Bytes,
  ctx: Context,
): Result<Pokemon | null> {
  if (isBadEgg(mon)) return fail("bad egg");
  const growth = mon.sub(PLAIN.growth, SUBSTRUCT_SIZE);
  const species = growth.u16le(GROWTH.species);
  if (species === 0) return ok(null);
  const attacks = mon.sub(PLAIN.attacks, SUBSTRUCT_SIZE);
  const misc = mon.sub(PLAIN.misc, SUBSTRUCT_SIZE);
  const fields: MonFields = {
    ...header(mon),
    species,
    heldItem: growth.u16le(GROWTH.heldItem),
    experience: growth.u32le(GROWTH.experience),
    friendship: growth.u8(GROWTH.friendship),
    ppBonuses: growth.u8(GROWTH.ppBonuses),
    moves: [0, 1, 2, 3].map((slot) => attacks.u16le(ATTACKS.moves + slot * 2)),
    pp: [0, 1, 2, 3].map((slot) => attacks.u8(ATTACKS.pp + slot)),
    evs: readEvs(mon.sub(PLAIN.evs, EVS.spd + 1)),
    pokerus: misc.u8(MISC.pokerus),
    metLocation: misc.u8(MISC.metLocation),
    origins: misc.u16le(MISC.origins),
    ivWord: misc.u32le(MISC.ivs),
    ball: ballItem(growth.u8(BALL_OFFSET)),
  };
  return ok(buildMon(fields, ctx, CFRU_RULES));
}

export function decodeCfruPartyMon(mon: Bytes, ctx: Context): Result<Pokemon> {
  const stored = decodeCfruStored(mon, ctx);
  if (!stored.ok) return stored;
  if (stored.value === null) return fail("species 0");
  return ok(withPartyBlock(mon, stored.value));
}

/** The four moves packed 10 bits each into 5 bytes, the first in the low bits. */
function packedMoves(bytes: Bytes): number[] {
  return [0, 1, 2, 3].map((slot) => {
    const bit = slot * MOVE_BITS;
    return Bytes.bits(bytes.u16le(bit >> 3), bit & 7, MOVE_BITS);
  });
}

/** A boxed Pokémon. It stores no PP and no party block (amendment 143 part 1). */
export function decodeCfruBoxMon(
  mon: Bytes,
  ctx: Context,
): Result<Pokemon | null> {
  if (isBadEgg(mon)) return fail("bad egg");
  const species = mon.u16le(BOX_RECORD.species);
  if (species === 0) return ok(null);
  return ok(
    buildMon(
      {
        ...header(mon),
        species,
        heldItem: mon.u16le(BOX_RECORD.heldItem),
        experience: mon.u32le(BOX_RECORD.experience),
        friendship: mon.u8(BOX_RECORD.friendship),
        ppBonuses: mon.u8(BOX_RECORD.ppBonuses),
        moves: packedMoves(mon.sub(BOX_RECORD.moves, 5)),
        pp: null,
        evs: readEvs(mon.sub(BOX_RECORD.evs, EVS.spd + 1)),
        pokerus: mon.u8(BOX_RECORD.pokerus),
        metLocation: mon.u8(BOX_RECORD.metLocation),
        origins: mon.u16le(BOX_RECORD.origins),
        ivWord: mon.u32le(BOX_RECORD.ivs),
        ball: ballItem(mon.u8(BOX_RECORD.ball)),
      },
      ctx,
      CFRU_RULES,
    ),
  );
}
