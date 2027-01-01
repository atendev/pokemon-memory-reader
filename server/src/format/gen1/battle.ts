import type {
  Battler,
  Pokemon,
  StatStages,
  Stats,
  Trainer,
} from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import type {
  BattleFrame,
  BattleTick,
  OpponentMonFrame,
} from "../../resource/battle-tracker";
import type { Bytes } from "../bytes";
import {
  dvs,
  isShiny,
  moves,
  NAME_LENGTH,
  PARTY_MAX,
  species,
  status,
  types,
} from "../gb/mon";
import { gbClear } from "../gb/outcome";
import { type Region, region, type Slices } from "../regions";
import {
  type BattleDecoder,
  type BattleProbe,
  type ClearTick,
  type DecodeContext,
  fail,
  ok,
  type ResourceDecoder,
  type Result,
} from "../types";
import { decodeMon, typeOf } from "./mon";
import { BATTLE_MON, PARTY_MON, TRAINER_NAME_LENGTH } from "./structs";

/** `wIsInBattle`: 1 wild, 2 trainer, 0xFF after a loss. */
const WILD = 1;
const TRAINER = 2;
const ENDED = 0xff;
/** `wBattleType` values in which the player sends out no mon: old man, Safari and Yellow's Pikachu. */
const NO_PLAYER_MON: ReadonlySet<number> = new Set([1, 2, 4]);
/** `wPlayerBattleStatus3` and `wEnemyBattleStatus3` bits. */
const STATUS3 = {
  toxic: 0x01,
  lightScreen: 0x02,
  reflect: 0x04,
  transformed: 0x08,
} as const;
const NEUTRAL_STAGE = 7;

interface ProbeRegions {
  readonly [name: string]: Region;
  readonly flag: Region;
}

interface ResultRegions {
  readonly [name: string]: Region;
  readonly result: Region;
  readonly enemyMon: Region;
}

interface FrameRegions extends ProbeRegions {
  readonly battleType: Region;
  readonly enemySpecies: Region;
  readonly trainerClass: Region;
  readonly trainerNo: Region;
  readonly trainerName: Region;
  readonly playerSlot: Region;
  readonly playerMon: Region;
  readonly enemyMon: Region;
  readonly enemyNick: Region;
  readonly playerStages: Region;
  readonly enemyStages: Region;
  readonly playerStatus3: Region;
  readonly enemyStatus3: Region;
  readonly playerParty: Region;
  readonly enemyCount: Region;
  readonly enemyParty: Region;
}

const probeRegions = ({ addresses }: Profile<"gen1">): ProbeRegions => ({
  flag: region(addresses.wIsInBattle, 1),
});

const frameRegions = (profile: Profile<"gen1">): FrameRegions => {
  const a = profile.addresses;
  return {
    ...probeRegions(profile),
    battleType: region(a.wBattleType, 1),
    enemySpecies: region(a.wEnemyMonSpecies2, 1),
    trainerClass: region(a.wTrainerClass, 1),
    trainerNo: region(a.wTrainerNo, 1),
    trainerName: region(a.wTrainerName, TRAINER_NAME_LENGTH),
    playerSlot: region(a.wPlayerMonNumber, 1),
    playerMon: region(a.wBattleMon, BATTLE_MON.size),
    enemyMon: region(a.wEnemyMon, BATTLE_MON.size),
    enemyNick: region(a.wEnemyMonNick, NAME_LENGTH),
    playerStages: region(a.wPlayerMonStatMods, 6),
    enemyStages: region(a.wEnemyMonStatMods, 6),
    playerStatus3: region(a.wPlayerBattleStatus3, 1),
    enemyStatus3: region(a.wEnemyBattleStatus3, 1),
    playerParty: region(a.wPartyMons, PARTY_MAX * PARTY_MON.size),
    enemyCount: region(a.wEnemyPartyCount, 1),
    enemyParty: region(a.wEnemyMons, PARTY_MAX * PARTY_MON.size),
  };
};

const running = (flag: number): boolean => flag === WILD || flag === TRAINER;

/**
 * The tick for every value but a running battle. `result` reads the outcome. A run and a catch
 * both leave DRAW, so a wild DRAW is `unknown`.
 */
function notRunning(flag: number) {
  return flag === ENDED
    ? ({ flag: "ended" } as const)
    : ({ flag: "clear", outcome: "unknown" } as const);
}

const stats = (mon: Bytes): Stats => ({
  hp: mon.u16be(BATTLE_MON.maxHp),
  atk: mon.u16be(BATTLE_MON.atk),
  def: mon.u16be(BATTLE_MON.def),
  spa: mon.u16be(BATTLE_MON.spc),
  spd: mon.u16be(BATTLE_MON.spc),
  spe: mon.u16be(BATTLE_MON.spe),
});

/** Stored 1 to 13 around a neutral 7, in the order atk, def, spe, special, acc, eva. */
function statStages(bytes: Bytes): StatStages {
  const at = (i: number) =>
    Math.min(6, Math.max(-6, bytes.u8(i) - NEUTRAL_STAGE));
  return {
    atk: at(0),
    def: at(1),
    spa: at(3),
    spd: at(3),
    spe: at(2),
    acc: at(4),
    eva: at(5),
  };
}

/** Toxic is a battle flag beside the status byte, which only says poison. */
function battleStatus(mon: Bytes, status3: number): Pokemon["status"] {
  const value = status(mon.u8(BATTLE_MON.status));
  return value === "poison" && status3 & STATUS3.toxic ? "toxic" : value;
}

const battleTypes = (mon: Bytes) =>
  types([mon.u8(BATTLE_MON.type1), mon.u8(BATTLE_MON.type2)], typeOf);

const battleMoves = (mon: Bytes, ctx: DecodeContext<unknown>) =>
  moves(mon, BATTLE_MON.moves, BATTLE_MON.pp, ctx, typeOf);

interface Side {
  readonly mon: Bytes;
  readonly stages: Bytes;
  readonly status3: number;
}

function battler(
  { mon, stages, status3 }: Side,
  owner: "player" | "opponent",
  partySlot: number,
  ctx: DecodeContext<unknown>,
): Battler {
  return {
    position: owner === "player" ? 0 : 1,
    owner,
    partySlot,
    species: species(mon.u8(BATTLE_MON.species), ctx),
    level: mon.u8(BATTLE_MON.level),
    types: battleTypes(mon),
    hp: mon.u16be(BATTLE_MON.hp),
    maxHp: mon.u16be(BATTLE_MON.maxHp),
    status: battleStatus(mon, status3),
    ability: null,
    heldItem: null,
    moves: battleMoves(mon, ctx).map(({ id, name, pp, maxPp }) => ({
      id,
      name,
      pp,
      maxPp,
    })),
    stats: stats(mon),
    statStages: statStages(stages),
  };
}

/**
 * A wild mon has no party record, so it is built from the battle struct (spec §7.8). After
 * Transform the struct's species and types are the player's, and `ownSpecies` is the mon's.
 */
function wildMon(
  { mon, status3 }: Side,
  ownSpecies: number,
  nickname: Bytes,
  ctx: DecodeContext<unknown>,
): OpponentMonFrame {
  // A catch attempt sets the bit too, and leaves the struct's own species.
  const transformed =
    (status3 & STATUS3.transformed) !== 0 &&
    mon.u8(BATTLE_MON.species) !== ownSpecies;
  const ivs = dvs(mon.u16be(BATTLE_MON.dvs));
  return {
    species: species(
      transformed ? ownSpecies : mon.u8(BATTLE_MON.species),
      ctx,
    ),
    nickname: ctx.charmap.decode(nickname),
    ot: null,
    isEgg: false,
    eggCycles: null,
    level: mon.u8(BATTLE_MON.level),
    experience: null,
    friendship: null,
    types: transformed ? null : battleTypes(mon),
    hp: mon.u16be(BATTLE_MON.hp),
    maxHp: mon.u16be(BATTLE_MON.maxHp),
    stats: transformed ? null : stats(mon),
    ivs,
    evs: null,
    status: battleStatus(mon, status3),
    ability: null,
    heldItem: null,
    nature: null,
    ball: null,
    pokerus: null,
    moves: battleMoves(mon, ctx),
    met: null,
    personality: null,
    language: null,
    shiny: isShiny(ivs),
    gender: null,
    hiddenPower: null,
    partySlot: 0,
    trainer: null,
  };
}

/**
 * A trainer's party from `wEnemyMons`. The game writes no nickname or OT name for it, and copies
 * the active mon's HP and status back only when it leaves the field, so those come from the battle.
 */
function trainerParty(
  slices: Slices<FrameRegions>,
  size: number,
  active: Battler,
  ctx: DecodeContext<unknown>,
): Result<OpponentMonFrame[]> {
  const party: OpponentMonFrame[] = [];
  for (let slot = 0; slot < size; slot++) {
    const mon = slices.enemyParty.sub(slot * PARTY_MON.size, PARTY_MON.size);
    const id = mon.u8(PARTY_MON.species);
    if (ctx.speciesData.dex(id) === null)
      return fail(`opponent party slot ${slot}: invalid species ${id}`);
    // The nickname buffer stands in for both names, which are replaced below.
    const stored = decodeMon(mon, slices.enemyNick, slices.enemyNick, ctx);
    const onField = slot === active.partySlot;
    party.push({
      ...stored,
      nickname: onField ? stored.nickname : null,
      ot: null,
      ...(onField && { hp: active.hp, status: active.status }),
      partySlot: slot,
      trainer: 0,
    });
  }
  return ok(party);
}

/** `wBattleMon` keeps the last battle's mon until the player's is sent out. A Transformed mon differs from its record, so it isn't compared. */
function stalePlayer(
  slices: Slices<FrameRegions>,
  slot: number,
): string | undefined {
  if (slices.playerStatus3.u8(0) & STATUS3.transformed) return undefined;
  const mon = slices.playerMon;
  const record = slices.playerParty.sub(slot * PARTY_MON.size, PARTY_MON.size);
  const same =
    mon.u8(BATTLE_MON.species) === record.u8(PARTY_MON.species) &&
    mon.u8(BATTLE_MON.level) === record.u8(PARTY_MON.level) &&
    mon.u16be(BATTLE_MON.dvs) === record.u16be(PARTY_MON.dvs);
  return same ? undefined : "the player's mon doesn't match its party record";
}

/** `wEnemyMon` is set up after the flag, so at first it can be the last battle's. */
function staleOpponent(
  slices: Slices<FrameRegions>,
  isTrainer: boolean,
  slot: number,
): string | undefined {
  if (slices.enemyStatus3.u8(0) & STATUS3.transformed) return undefined;
  const expected = isTrainer
    ? slices.enemyParty.u8(slot * PARTY_MON.size + PARTY_MON.species)
    : slices.enemySpecies.u8(0);
  return slices.enemyMon.u8(BATTLE_MON.species) === expected
    ? undefined
    : "the opponent's mon doesn't match the battle it is in";
}

function decodeFrame(
  slices: Slices<FrameRegions>,
  isTrainer: boolean,
  ctx: DecodeContext<unknown>,
): Result<BattleFrame> {
  const enemy: Side = {
    mon: slices.enemyMon,
    stages: slices.enemyStages,
    status3: slices.enemyStatus3.u8(0),
  };
  const player: Side = {
    mon: slices.playerMon,
    stages: slices.playerStages,
    status3: slices.playerStatus3.u8(0),
  };
  if (enemy.mon.u8(BATTLE_MON.species) === 0)
    return fail("opponent active species is 0");

  const size = isTrainer ? slices.enemyCount.u8(0) : 1;
  if (size < 1 || size > PARTY_MAX)
    return fail(`opponent party count ${size} is out of range`);
  // A wild mon has no party slot, and the byte holds its level.
  const enemySlot = isTrainer ? enemy.mon.u8(BATTLE_MON.partySlot) : 0;
  if (enemySlot >= size) return fail("no opponent mon is sent out yet");

  const opponent = battler(enemy, "opponent", enemySlot, ctx);

  const hasPlayer = !NO_PLAYER_MON.has(slices.battleType.u8(0));
  const playerSlot = slices.playerSlot.u8(0);
  if (hasPlayer && playerSlot >= PARTY_MAX)
    return fail(`player party slot ${playerSlot} is out of range`);

  const party = isTrainer
    ? trainerParty(slices, size, opponent, ctx)
    : ok([wildMon(enemy, slices.enemySpecies.u8(0), slices.enemyNick, ctx)]);
  if (!party.ok) return party;

  const trainers: Trainer[] = isTrainer
    ? [
        {
          id: slices.trainerNo.u8(0),
          classId: slices.trainerClass.u8(0),
          className: null,
          name: ctx.charmap.decode(slices.trainerName),
          prizeMoney: null,
          items: null,
        },
      ]
    : [];

  const conditions = ({ status3 }: Side) => ({
    reflect: (status3 & STATUS3.reflect) !== 0,
    lightScreen: (status3 & STATUS3.lightScreen) !== 0,
    safeguard: null,
    mist: null,
    spikes: null,
  });

  return ok({
    kind: isTrainer ? "trainer" : "wild",
    format: "single",
    modes: [],
    turn: null,
    player: {
      active: hasPlayer ? [battler(player, "player", playerSlot, ctx)] : [],
      partner: null,
    },
    opponent: { active: [opponent], party: party.value, trainers },
    wildTransformed: !isTrainer && (enemy.status3 & STATUS3.transformed) !== 0,
    field: {
      weather: null,
      terrain: null,
      sides: { player: conditions(player), opponent: conditions(enemy) },
    },
    stale:
      staleOpponent(slices, isTrainer, enemySlot) ??
      (hasPlayer ? stalePlayer(slices, playerSlot) : undefined),
  });
}

const probe: ResourceDecoder<Profile<"gen1">, ProbeRegions, BattleProbe> = {
  regions: probeRegions,
  decode({ flag }) {
    const value = flag.u8(0);
    return ok(running(value) ? { flag: "set" } : notRunning(value));
  },
};

const result: ResourceDecoder<Profile<"gen1">, ResultRegions, ClearTick> = {
  regions: ({ addresses }) => ({
    result: region(addresses.wBattleResult, 1),
    enemyMon: region(addresses.wEnemyMon, BATTLE_MON.size),
  }),
  decode: ({ result, enemyMon }) =>
    ok(
      gbClear(
        result.u8(0),
        enemyMon.u8(BATTLE_MON.species),
        enemyMon.u16be(BATTLE_MON.hp),
        "unknown",
      ),
    ),
};

const frame: ResourceDecoder<Profile<"gen1">, FrameRegions, BattleTick> = {
  regions: frameRegions,
  decode(slices, ctx) {
    const value = slices.flag.u8(0);
    if (!running(value)) return ok(notRunning(value));
    return ok({
      flag: "set",
      frame: decodeFrame(slices, value === TRAINER, ctx),
    });
  },
};

/**
 * The Gen 1 battle reader: `wIsInBattle` as the flag, then the battle WRAM while it reads 1 or 2
 * (spec §6.4, §7.8). Gen 1 has no doubles, weather or turn counter, and its trainers have no
 * ROM table fields yet.
 */
export const gen1Battle: BattleDecoder<Profile<"gen1">> = {
  probe,
  frame,
  result,
};
