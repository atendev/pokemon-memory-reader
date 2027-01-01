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
import { decodeMon, gender, heldItem, hiddenPower, typeOf } from "./mon";
import { BATTLE_MON, CLASS_NAME_LENGTH, PARTY_MON } from "./structs";

/** `wBattleMode`: 1 wild, 2 trainer. */
const WILD = 1;
const TRAINER = 2;
/** `wBattleType` values in which the player sends out no mon: the debug and catching tutorial battles. */
const NO_PLAYER_MON: ReadonlySet<number> = new Set([2, 3]);
/** `wPlayerSubStatus4` and `wPlayerSubStatus5` bits, and the enemy's. */
const MIST = 0x02;
const TOXIC = 0x01;
const TRANSFORMED = 0x08;
/** `wPlayerScreens` and `wEnemyScreens` bits. */
const SCREENS = {
  spikes: 0x01,
  safeguard: 0x04,
  lightScreen: 0x08,
  reflect: 0x10,
} as const;
/** `wBattleWeather`. The values above these mark a weather's last message, after it has ended. */
const WEATHER: Readonly<Record<number, "rain" | "sun" | "sandstorm">> = {
  1: "rain",
  2: "sun",
  3: "sandstorm",
};
const NEUTRAL_STAGE = 7;
/** `RIVAL1`, whose class name buffer holds the rival's own name. */
const RIVAL_CLASS = 9;

interface ProbeRegions {
  readonly [name: string]: Region;
  readonly mode: Region;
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
  readonly className: Region;
  readonly trainerItems: Region;
  readonly playerSlot: Region;
  readonly enemySlot: Region;
  readonly playerMon: Region;
  readonly enemyMon: Region;
  readonly enemyNick: Region;
  readonly playerStages: Region;
  readonly enemyStages: Region;
  readonly playerStatus4: Region;
  readonly enemyStatus4: Region;
  readonly playerStatus5: Region;
  readonly enemyStatus5: Region;
  readonly playerScreens: Region;
  readonly enemyScreens: Region;
  readonly weather: Region;
  readonly playerParty: Region;
  readonly enemyCount: Region;
  readonly enemyParty: Region;
}

const probeRegions = ({ addresses }: Profile<"gen2">): ProbeRegions => ({
  mode: region(addresses.wBattleMode, 1),
});

const frameRegions = (profile: Profile<"gen2">): FrameRegions => {
  const a = profile.addresses;
  return {
    ...probeRegions(profile),
    battleType: region(a.wBattleType, 1),
    enemySpecies: region(a.wTempEnemyMonSpecies, 1),
    trainerClass: region(a.wOtherTrainerClass, 1),
    trainerNo: region(a.wOtherTrainerID, 1),
    className: region(a.wOTClassName, CLASS_NAME_LENGTH),
    trainerItems: region(a.wEnemyTrainerItem1, 2),
    playerSlot: region(a.wCurBattleMon, 1),
    enemySlot: region(a.wCurOTMon, 1),
    playerMon: region(a.wBattleMon, BATTLE_MON.size),
    enemyMon: region(a.wEnemyMon, BATTLE_MON.size),
    enemyNick: region(a.wEnemyMonNickname, NAME_LENGTH),
    playerStages: region(a.wPlayerStatLevels, 7),
    enemyStages: region(a.wEnemyStatLevels, 7),
    playerStatus4: region(a.wPlayerSubStatus4, 1),
    enemyStatus4: region(a.wEnemySubStatus4, 1),
    playerStatus5: region(a.wPlayerSubStatus5, 1),
    enemyStatus5: region(a.wEnemySubStatus5, 1),
    playerScreens: region(a.wPlayerScreens, 1),
    enemyScreens: region(a.wEnemyScreens, 1),
    weather: region(a.wBattleWeather, 1),
    playerParty: region(a.wPartyMons, PARTY_MAX * PARTY_MON.size),
    enemyCount: region(a.wOTPartyCount, 1),
    enemyParty: region(a.wOTPartyMons, PARTY_MAX * PARTY_MON.size),
  };
};

const running = (mode: number): boolean => mode === WILD || mode === TRAINER;

/** `result` reads the outcome. A run leaves DRAW. A catch leaves WIN, `unknown` above 0 HP. */
const CLEAR = { flag: "clear", outcome: "unknown" } as const;

/** Stored 1 to 13 around a neutral 7, in the order atk, def, spe, spa, spd, acc, eva. */
function statStages(bytes: Bytes): StatStages {
  const at = (i: number) =>
    Math.min(6, Math.max(-6, bytes.u8(i) - NEUTRAL_STAGE));
  return {
    atk: at(0),
    def: at(1),
    spe: at(2),
    spa: at(3),
    spd: at(4),
    acc: at(5),
    eva: at(6),
  };
}

interface Side {
  readonly mon: Bytes;
  readonly stages: Bytes;
  readonly status4: number;
  readonly status5: number;
  readonly screens: number;
}

const stats = (mon: Bytes): Stats => ({
  hp: mon.u16be(BATTLE_MON.maxHp),
  atk: mon.u16be(BATTLE_MON.atk),
  def: mon.u16be(BATTLE_MON.def),
  spa: mon.u16be(BATTLE_MON.spa),
  spd: mon.u16be(BATTLE_MON.spd),
  spe: mon.u16be(BATTLE_MON.spe),
});

/** Toxic is a battle flag beside the status byte, which only says poison. */
function battleStatus({ mon, status5 }: Side): Pokemon["status"] {
  const value = status(mon.u8(BATTLE_MON.status));
  return value === "poison" && status5 & TOXIC ? "toxic" : value;
}

const battleTypes = (mon: Bytes) =>
  types([mon.u8(BATTLE_MON.type1), mon.u8(BATTLE_MON.type2)], typeOf);

const battleMoves = (mon: Bytes, ctx: DecodeContext<unknown>) =>
  moves(mon, BATTLE_MON.moves, BATTLE_MON.pp, ctx, typeOf);

function battler(
  side: Side,
  owner: "player" | "opponent",
  partySlot: number,
  ctx: DecodeContext<unknown>,
): Battler {
  const { mon, stages } = side;
  return {
    position: owner === "player" ? 0 : 1,
    owner,
    partySlot,
    species: species(mon.u8(BATTLE_MON.species), ctx),
    level: mon.u8(BATTLE_MON.level),
    types: battleTypes(mon),
    hp: mon.u16be(BATTLE_MON.hp),
    maxHp: mon.u16be(BATTLE_MON.maxHp),
    status: battleStatus(side),
    ability: null,
    heldItem: heldItem(mon.u8(BATTLE_MON.item), ctx),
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
 * Transform the struct's species, types and DVs are the player's, and `ownSpecies` is the mon's.
 */
function wildMon(
  side: Side,
  ownSpecies: number,
  nickname: Bytes,
  ctx: DecodeContext<unknown>,
): OpponentMonFrame {
  const { mon } = side;
  // A catch attempt sets the bit too, and leaves the struct's own species.
  const transformed =
    (side.status5 & TRANSFORMED) !== 0 &&
    mon.u8(BATTLE_MON.species) !== ownSpecies;
  const id = transformed ? ownSpecies : mon.u8(BATTLE_MON.species);
  const info = ctx.speciesData.info(id);
  const ivs = dvs(mon.u16be(BATTLE_MON.dvs));
  return {
    species: species(id, ctx),
    nickname: ctx.charmap.decode(nickname),
    ot: null,
    isEgg: false,
    eggCycles: null,
    level: mon.u8(BATTLE_MON.level),
    experience: null,
    friendship: null,
    types: !transformed
      ? battleTypes(mon)
      : info
        ? types(info.types, typeOf)
        : null,
    hp: mon.u16be(BATTLE_MON.hp),
    maxHp: mon.u16be(BATTLE_MON.maxHp),
    stats: transformed ? null : stats(mon),
    ivs,
    evs: null,
    status: battleStatus(side),
    ability: null,
    heldItem: heldItem(mon.u8(BATTLE_MON.item), ctx),
    nature: null,
    ball: null,
    pokerus: null,
    moves: battleMoves(mon, ctx),
    met: null,
    personality: null,
    language: null,
    shiny: isShiny(ivs),
    gender: info && !transformed ? gender(info.genderRatio, ivs) : null,
    hiddenPower: transformed ? null : hiddenPower(ivs),
    partySlot: 0,
    trainer: null,
  };
}

/**
 * A trainer's party from `wOTPartyMons`. The game writes no nickname for it, and its OT name buffer
 * holds the player's, so only the mon on the field is named and HP and status come from the battle.
 */
function trainerParty(
  slices: Slices<FrameRegions>,
  size: number,
  active: Battler,
  ctx: DecodeContext<Profile<"gen2">>,
): Result<OpponentMonFrame[]> {
  const party: OpponentMonFrame[] = [];
  for (let slot = 0; slot < size; slot++) {
    const mon = slices.enemyParty.sub(slot * PARTY_MON.size, PARTY_MON.size);
    const id = mon.u8(PARTY_MON.species);
    if (ctx.speciesData.dex(id) === null)
      return fail(`opponent party slot ${slot}: invalid species ${id}`);
    // The nickname buffer stands in for both names, which are replaced below.
    const stored = decodeMon(
      mon,
      slices.enemyNick,
      slices.enemyNick,
      false,
      ctx,
    );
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
  if (slices.playerStatus5.u8(0) & TRANSFORMED) return undefined;
  const mon = slices.playerMon;
  const record = slices.playerParty.sub(slot * PARTY_MON.size, PARTY_MON.size);
  const same =
    mon.u8(BATTLE_MON.species) === record.u8(PARTY_MON.species) &&
    mon.u8(BATTLE_MON.level) === record.u8(PARTY_MON.level) &&
    mon.u16be(BATTLE_MON.dvs) === record.u16be(PARTY_MON.dvs);
  return same ? undefined : "the player's mon doesn't match its party record";
}

/** `wEnemyMon` is set up after the mode, so at first it can be the last battle's. */
function staleOpponent(
  slices: Slices<FrameRegions>,
  isTrainer: boolean,
  slot: number,
): string | undefined {
  if (slices.enemyStatus5.u8(0) & TRANSFORMED) return undefined;
  const expected = isTrainer
    ? slices.enemyParty.u8(slot * PARTY_MON.size + PARTY_MON.species)
    : slices.enemySpecies.u8(0);
  return slices.enemyMon.u8(BATTLE_MON.species) === expected
    ? undefined
    : "the opponent's mon doesn't match the battle it is in";
}

/** The game keeps the class name in RAM but not the trainer's, and a used item is cleared. */
function trainer(
  slices: Slices<FrameRegions>,
  ctx: DecodeContext<unknown>,
): Trainer {
  const classId = slices.trainerClass.u8(0);
  const text = ctx.charmap.decode(slices.className);
  const isRival = classId === RIVAL_CLASS;
  return {
    id: slices.trainerNo.u8(0),
    classId,
    className: isRival ? null : text,
    name: isRival ? text : null,
    prizeMoney: null,
    items: [0, 1].flatMap((i) => {
      const item = heldItem(slices.trainerItems.u8(i), ctx);
      return item ? [item] : [];
    }),
  };
}

function decodeFrame(
  slices: Slices<FrameRegions>,
  isTrainer: boolean,
  ctx: DecodeContext<Profile<"gen2">>,
): Result<BattleFrame> {
  const side = (who: "player" | "enemy"): Side => ({
    mon: slices[`${who}Mon`],
    stages: slices[`${who}Stages`],
    status4: slices[`${who}Status4`].u8(0),
    status5: slices[`${who}Status5`].u8(0),
    screens: slices[`${who}Screens`].u8(0),
  });
  const enemy = side("enemy");
  const player = side("player");
  if (enemy.mon.u8(BATTLE_MON.species) === 0)
    return fail("opponent active species is 0");

  const size = isTrainer ? slices.enemyCount.u8(0) : 1;
  if (size < 1 || size > PARTY_MAX)
    return fail(`opponent party count ${size} is out of range`);
  // `wCurOTMon` is 0xFF before a trainer's first mon is sent out.
  const enemySlot = isTrainer ? slices.enemySlot.u8(0) : 0;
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

  const conditions = ({ screens, status4 }: Side) => ({
    reflect: (screens & SCREENS.reflect) !== 0,
    lightScreen: (screens & SCREENS.lightScreen) !== 0,
    safeguard: (screens & SCREENS.safeguard) !== 0,
    mist: (status4 & MIST) !== 0,
    spikes: screens & SCREENS.spikes ? 1 : 0,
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
    opponent: {
      active: [opponent],
      party: party.value,
      trainers: isTrainer ? [trainer(slices, ctx)] : [],
    },
    wildTransformed: !isTrainer && (enemy.status5 & TRANSFORMED) !== 0,
    field: {
      weather: WEATHER[slices.weather.u8(0)] ?? "none",
      terrain: null,
      sides: { player: conditions(player), opponent: conditions(enemy) },
    },
    stale:
      staleOpponent(slices, isTrainer, enemySlot) ??
      (hasPlayer ? stalePlayer(slices, playerSlot) : undefined),
  });
}

const probe: ResourceDecoder<Profile<"gen2">, ProbeRegions, BattleProbe> = {
  regions: probeRegions,
  decode: ({ mode }) => ok(running(mode.u8(0)) ? { flag: "set" } : CLEAR),
};

const result: ResourceDecoder<Profile<"gen2">, ResultRegions, ClearTick> = {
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
        "ran",
      ),
    ),
};

const frame: ResourceDecoder<Profile<"gen2">, FrameRegions, BattleTick> = {
  regions: frameRegions,
  decode(slices, ctx) {
    const mode = slices.mode.u8(0);
    if (!running(mode)) return ok(CLEAR);
    return ok({
      flag: "set",
      frame: decodeFrame(slices, mode === TRAINER, ctx),
    });
  },
};

/**
 * The Gen 2 battle reader: `wBattleMode` as the flag, then the battle WRAM while it reads 1 or 2
 * (spec §6.4, §7.8). Gen 2 has no doubles or terrain, and no verified turn counter.
 */
export const gen2Battle: BattleDecoder<Profile<"gen2">> = {
  probe,
  frame,
  result,
};
