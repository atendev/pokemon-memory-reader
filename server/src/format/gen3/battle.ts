import type {
  BattleMove,
  Battler,
  StatStages,
  Stats,
  Trainer,
} from "@pokemon-memory-reader/api/schemas";
import type {
  BattleField,
  BattleOutcome,
} from "@pokemon-memory-reader/api/types";
import type { ProfileAddress } from "@pokemon-memory-reader/internal/memory";
import type {
  BattleFrame,
  BattleTick,
  OpponentMonFrame,
} from "../../resource/battle-tracker";
import { Bytes } from "../bytes";
import { type Region, region, type Slices } from "../regions";
import {
  type BattleDecoder,
  type BattleProbe,
  type DecodeContext,
  fail,
  ok,
  type ResourceDecoder,
  type Result,
  type TrainerFill,
} from "../types";
import {
  decodeBoxMon,
  decodePartyMon,
  type MonRules,
  ref,
  speciesTypes,
  status,
  typeOf,
} from "./mon";
import { GEN3_CONSTANT_DEFAULTS } from "./profile";
import type { Gen3Family } from "./save";
import { PARTY_MAX, PARTY_MON } from "./structs";
import { gen3Trainers } from "./trainers";

/** `gMain.inBattle` is bit 1 of one byte of `struct Main`, at +0x439 in Emerald and FireRed. The profile's `constants.inBattleOffset` moves the byte. */
const IN_BATTLE_MASK = 0x02;

/** Layout of `struct BattlePokemon` (0x58 bytes, pokeemerald `include/pokemon.h`). */
const BATTLE_MON = {
  size: 0x58,
  species: 0x00,
  atk: 0x02,
  def: 0x04,
  spe: 0x06,
  spa: 0x08,
  spd: 0x0a,
  moves: 0x0c,
  statStages: 0x18,
  ability: 0x20,
  types: 0x21,
  pp: 0x24,
  hp: 0x28,
  level: 0x2a,
  maxHp: 0x2c,
  item: 0x2e,
  ppBonuses: 0x3b,
  personality: 0x48,
  status1: 0x4c,
} as const;

const BATTLERS = 4;
/** `gBattleMons` and `gBattlerPartyIndexes` order: player, opponent, partner (or the player's second mon), second opponent. */
const PLAYER = 0;
const OPPONENT = 1;
const PARTNER = 2;
const OPPONENT_2 = 3;

/** Stat stage bytes in `statStages`, each stored 0 to 12 around a neutral 6. */
const STAGE = {
  atk: 1,
  def: 2,
  spe: 3,
  spa: 4,
  spd: 5,
  acc: 6,
  eva: 7,
} as const;
const NEUTRAL_STAGE = 6;

/** `gBattleTypeFlags` bits (pokeemerald `include/constants/battle.h`: DOUBLE 0, TRAINER 3, MULTI 6, TWO_OPPONENTS 15, INGAME_PARTNER 22). Double is bit 0 alone: `battle_setup.c` sets DOUBLE | TWO_OPPONENTS | TRAINER together for a two-opponent battle. */
const TYPE = {
  double: 1 << 0,
  trainer: 1 << 3,
  multi: 1 << 6,
  twoOpponents: 1 << 15,
  inGamePartner: 1 << 22,
} as const;

/**
 * The battle types whose trainer ID has no `gTrainers` entry, or one that isn't the opponent: link
 * (1), Battle Tower (8), e-Reader (11), Dome (16), Palace (17), Arena (18), Factory (19), Pike
 * (20), Pyramid (21), Tower link multi (23), recorded link (25), Trainer Hill (26) and secret
 * base (27). Bit 19 is also Trainer Tower in FireRed and LeafGreen. Their table-derived `Trainer` fields stay null (spec §7.8).
 */
const TABLELESS_TYPES = [
  1, 8, 11, 16, 17, 18, 19, 20, 21, 23, 25, 26, 27,
].reduce((mask, bit) => mask | (1 << bit), 0);

/** A two-opponent battle keeps trainer B's party in `gEnemyParty` slots 3 to 5. */
const TWO_OPPONENT_SPLIT = 3;

/** `gSideStatuses` bits (pokeemerald `SIDE_STATUS_*` in `include/constants/battle.h`). */
const SIDE = {
  reflect: 0x1,
  lightScreen: 0x2,
  spikes: 0x10,
  safeguard: 0x20,
  mist: 0x100,
} as const;
/** `gSideTimers` holds one 12-byte `struct SideTimer` per side, with `spikesAmount` at +10 in Emerald and FireRed. The profile's `constants.sideTimerSpikesOffset` moves it. */
const SIDE_TIMER_SIZE = 12;

/** `gBattleResults.battleTurnCounter`, at +0x13 in pokeemerald, pokefirered and pokeruby. It is 0 during the first turn and stops at 255. */
const TURN_COUNTER_OFFSET = 0x13;

/** `gBattleWeather` bits (pokeemerald `B_WEATHER_*`): temporary, downpour and permanent rain, sandstorm, sun, hail. */
const WEATHER = {
  rain: 0x07,
  sandstorm: 0x18,
  sun: 0x60,
  hail: 0x80,
} as const;

const OUTCOME_MASK = 0x7f;
/** `B_OUTCOME_*` values mapped to the API outcome (spec §7.8). Anything else is `unknown`. */
const OUTCOMES: Readonly<Record<number, BattleOutcome>> = {
  1: "won",
  2: "lost",
  3: "drew",
  4: "ran",
  5: "ran",
  7: "caught",
  9: "forfeited",
};

/** The API outcome for a raw `gBattleOutcome`, read in the cycle the in-battle flag clears. */
export function gen3Outcome(raw: number): BattleOutcome {
  return OUTCOMES[raw & OUTCOME_MASK] ?? "unknown";
}

/** What differs between the formats that share these battle globals. */
export interface BattleRules {
  readonly typeFlags: {
    readonly double: number;
    readonly trainer: number;
    /** Either of the partner bits. */
    readonly partner: number;
    readonly twoOpponents: number;
    /** The battle types whose table-derived `Trainer` fields stay null. */
    readonly tableless: number;
  };
  weather(raw: number): BattleField["weather"];
  /** The terrain byte, for a format that has terrain. */
  readonly terrain?: {
    readonly at: ProfileAddress;
    value(raw: number): BattleField["terrain"];
  };
  /** The layers a side's `spikesAmount` byte holds. */
  spikesLayers(raw: number): number;
  readonly typeOf: MonRules["typeOf"];
  /** A 100-byte record, without the party block. Null for an empty slot. */
  readonly decodeStored: typeof decodeBoxMon;
  readonly decodeParty: typeof decodePartyMon;
  readonly trainers: TrainerFill<Gen3Family>;
}

interface ProbeRegions {
  readonly [name: string]: Region;
  readonly flag: Region;
  readonly outcome: Region;
}

interface FrameRegions extends ProbeRegions {
  readonly typeFlags: Region;
  readonly mons: Region;
  readonly partyIndexes: Region;
  readonly playerParty: Region;
  readonly enemyParty: Region;
  readonly opponentA: Region;
  readonly opponentB: Region;
  readonly weather: Region;
  readonly turnCounter: Region;
  readonly sideStatuses: Region;
  readonly sideTimers: Region;
}

const probeRegions = (profile: Gen3Family): ProbeRegions => {
  const { gMain, gBattleOutcome } = profile.addresses;
  return {
    flag: region(
      {
        ...gMain,
        offset:
          gMain.offset +
          (profile.constants.inBattleOffset ??
            GEN3_CONSTANT_DEFAULTS.inBattleOffset),
      },
      1,
    ),
    outcome: region(gBattleOutcome, 1),
  };
};

const frameRegions = (
  profile: Gen3Family,
  rules: BattleRules,
): FrameRegions => {
  const a = profile.addresses;
  return {
    ...probeRegions(profile),
    typeFlags: region(a.gBattleTypeFlags, 4),
    mons: region(a.gBattleMons, BATTLERS * BATTLE_MON.size),
    partyIndexes: region(a.gBattlerPartyIndexes, BATTLERS * 2),
    playerParty: region(a.gPlayerParty, PARTY_MAX * PARTY_MON.size),
    enemyParty: region(a.gEnemyParty, PARTY_MAX * PARTY_MON.size),
    opponentA: region(a.gTrainerBattleOpponent_A, 2),
    // FireRed and LeafGreen have no second opposing trainer, so B reads A and `decodeFrame` never uses it.
    opponentB: region(
      a.gTrainerBattleOpponent_B ?? a.gTrainerBattleOpponent_A,
      2,
    ),
    weather: region(a.gBattleWeather, 2),
    turnCounter: region(
      {
        ...a.gBattleResults,
        offset: a.gBattleResults.offset + TURN_COUNTER_OFFSET,
      },
      1,
    ),
    sideStatuses: region(a.gSideStatuses, 4),
    sideTimers: region(a.gSideTimers, 2 * SIDE_TIMER_SIZE),
    ...(rules.terrain && { terrain: region(rules.terrain.at, 1) }),
  };
};

const flagSet = (flag: Bytes): boolean => (flag.u8(0) & IN_BATTLE_MASK) !== 0;

function weather(raw: number): BattleField["weather"] {
  if (raw & WEATHER.rain) return "rain";
  if (raw & WEATHER.sandstorm) return "sandstorm";
  if (raw & WEATHER.sun) return "sun";
  if (raw & WEATHER.hail) return "hail";
  return "none";
}

function side(
  statuses: number,
  timers: Bytes,
  index: number,
  spikesOffset: number,
  rules: BattleRules,
) {
  const has = (bit: number) => (statuses & bit) !== 0;
  const spikesAmount = rules.spikesLayers(
    timers.u8(index * SIDE_TIMER_SIZE + spikesOffset),
  );
  return {
    reflect: has(SIDE.reflect),
    lightScreen: has(SIDE.lightScreen),
    safeguard: has(SIDE.safeguard),
    mist: has(SIDE.mist),
    spikes: has(SIDE.spikes) ? spikesAmount : 0,
  };
}

/** A stage byte is 0 to 12 around neutral 6. A stray value clamps so the API's -6 to +6 range holds. */
const stage = (mon: Bytes, at: number): number =>
  Math.min(6, Math.max(-6, mon.u8(BATTLE_MON.statStages + at) - NEUTRAL_STAGE));

function decodeBattler(
  mon: Bytes,
  position: number,
  owner: Battler["owner"],
  partySlot: number | null,
  ctx: DecodeContext<Gen3Family>,
  rules: BattleRules,
): Battler | null {
  const speciesId = mon.u16le(BATTLE_MON.species);
  if (speciesId === 0) return null;

  const ppBonuses = mon.u8(BATTLE_MON.ppBonuses);
  const moves: BattleMove[] = [];
  for (let slot = 0; slot < 4; slot++) {
    const id = mon.u16le(BATTLE_MON.moves + slot * 2);
    if (id === 0) continue;
    const base = ctx.moveData.move(id)?.basePp;
    moves.push({
      id,
      name: ctx.names.moves(id),
      pp: mon.u8(BATTLE_MON.pp + slot),
      maxPp:
        base === undefined
          ? null
          : base + Math.floor(base / 5) * Bytes.bits(ppBonuses, slot * 2, 2),
    });
  }

  const abilityId = mon.u8(BATTLE_MON.ability);
  const itemId = mon.u16le(BATTLE_MON.item);
  const maxHp = mon.u16le(BATTLE_MON.maxHp);
  const stats: Stats = {
    hp: maxHp,
    atk: mon.u16le(BATTLE_MON.atk),
    def: mon.u16le(BATTLE_MON.def),
    spa: mon.u16le(BATTLE_MON.spa),
    spd: mon.u16le(BATTLE_MON.spd),
    spe: mon.u16le(BATTLE_MON.spe),
  };
  const statStages: StatStages = {
    atk: stage(mon, STAGE.atk),
    def: stage(mon, STAGE.def),
    spa: stage(mon, STAGE.spa),
    spd: stage(mon, STAGE.spd),
    spe: stage(mon, STAGE.spe),
    acc: stage(mon, STAGE.acc),
    eva: stage(mon, STAGE.eva),
  };

  // The struct's own types, so a Transformed mon shows the copied ones. The species table covers a struct with a type ID outside the table.
  const info = ctx.speciesData.info(speciesId);
  const structTypes = speciesTypes(
    [mon.u8(BATTLE_MON.types), mon.u8(BATTLE_MON.types + 1)],
    rules.typeOf,
  );
  const types =
    structTypes ?? (info ? speciesTypes(info.types, rules.typeOf) : null);

  return {
    position,
    owner,
    partySlot,
    species: {
      id: speciesId,
      dex: ctx.speciesData.dex(speciesId),
      name: ctx.names.species(speciesId),
    },
    level: mon.u8(BATTLE_MON.level),
    types,
    hp: mon.u16le(BATTLE_MON.hp),
    maxHp,
    status: status(mon.u32le(BATTLE_MON.status1)),
    ability:
      abilityId === 0 ? null : ref(abilityId, ctx.names.abilities(abilityId)),
    heldItem: itemId === 0 ? null : ref(itemId, ctx.names.items(itemId)),
    moves,
    stats,
    statStages,
  };
}

/**
 * `CB2_InitBattleInternal` sets `gMain.inBattle`, with `gEnemyParty` already built, many frames before
 * `BattleIntroDrawTrainersOrMonsSprites` copies the party records into `gBattleMons` (pokeemerald
 * `src/battle_main.c`; the same order in pokefirered and pokeruby). Until that copy the active mons
 * are the last battle's. It copies every battler at once, so the first two answer for all four.
 * Leftovers with the same personality and HP as the new party records pass.
 */
function staleBattler(slices: Slices<FrameRegions>): string | undefined {
  const sides = [
    [PLAYER, slices.playerParty],
    [OPPONENT, slices.enemyParty],
  ] as const;
  for (const [battler, party] of sides) {
    const mon = slices.mons.sub(battler * BATTLE_MON.size, BATTLE_MON.size);
    // The Safari Zone zeroes the player's battler.
    if (mon.u16le(BATTLE_MON.species) === 0) continue;
    const slot = slices.partyIndexes.u16le(battler * 2);
    const record = slot * PARTY_MON.size;
    if (
      slot >= PARTY_MAX ||
      mon.u32le(BATTLE_MON.personality) !==
        party.u32le(record + PARTY_MON.personality) ||
      mon.u16le(BATTLE_MON.hp) !== party.u16le(record + PARTY_MON.hp)
    )
      return `battler ${battler} doesn't match its party record`;
  }
  return undefined;
}

function decodeFrame(
  slices: Slices<FrameRegions>,
  ctx: DecodeContext<Gen3Family>,
  rules: BattleRules,
): Result<BattleFrame> {
  const typeFlags = slices.typeFlags.u32le(0);
  const bits = rules.typeFlags;
  // Only a format with terrain declares the region.
  const { terrain } = slices as Readonly<Record<string, Bytes | undefined>>;
  const isTrainer = (typeFlags & bits.trainer) !== 0;
  const isDouble = (typeFlags & bits.double) !== 0;
  const hasPartner = (typeFlags & bits.partner) !== 0 && isDouble;

  // Bit 15 is `BATTLE_TYPE_GHOST` in pokefirered, so only a profile with a trainer B symbol reads it as two opponents.
  const twoOpponents =
    isTrainer &&
    ctx.profile.addresses.gTrainerBattleOpponent_B !== undefined &&
    (typeFlags & bits.twoOpponents) !== 0;
  const monAt = (battler: number): Bytes =>
    slices.mons.sub(battler * BATTLE_MON.size, BATTLE_MON.size);
  const partyIndex = (battler: number): number =>
    slices.partyIndexes.u16le(battler * 2);

  if (monAt(OPPONENT).u16le(BATTLE_MON.species) === 0)
    return fail("opponent active species is 0");

  const battlers = (
    positions: readonly number[],
    owner: (position: number) => Battler["owner"],
    slot: (position: number) => number | null,
  ): Battler[] =>
    positions.flatMap((position) => {
      const battler = decodeBattler(
        monAt(position),
        position,
        owner(position),
        slot(position),
        ctx,
        rules,
      );
      return battler === null ? [] : [battler];
    });

  const playerPositions = isDouble ? [PLAYER, PARTNER] : [PLAYER];
  const opponentPositions = isDouble ? [OPPONENT, OPPONENT_2] : [OPPONENT];
  const playerActive = battlers(
    playerPositions,
    (position) => (position === PARTNER && hasPartner ? "partner" : "player"),
    // A partner's mon isn't in the player's party memory, so its slot stays null until a fixture confirms it.
    (position) =>
      position === PARTNER && hasPartner ? null : partyIndex(position),
  );
  const opponentActive = battlers(
    opponentPositions,
    () => "opponent",
    partyIndex,
  );

  const onField = new Set(opponentActive.map((battler) => battler.partySlot));
  const party: OpponentMonFrame[] = [];
  // Every slot is read: `gEnemyPartyCount` is written only by trading, so in a battle it is 0 or stale. The game clears the slots before filling them.
  for (let slot = 0; slot < PARTY_MAX; slot++) {
    // A wild battle lists only the wild mons on the field (spec §7.8).
    if (!isTrainer && !onField.has(slot)) continue;
    const bytes = slices.enemyParty.sub(slot * PARTY_MON.size, PARTY_MON.size);
    const stored = rules.decodeStored(bytes, ctx);
    if (stored.ok && stored.value === null) continue;
    const decoded = rules.decodeParty(bytes, ctx);
    if (!decoded.ok)
      return fail(`opponent party slot ${slot}: ${decoded.reason}`);
    party.push({
      ...decoded.value,
      partySlot: slot,
      // An index into `opponent.trainers`.
      trainer: !isTrainer
        ? null
        : twoOpponents && slot >= TWO_OPPONENT_SPLIT
          ? 1
          : 0,
    });
  }
  if (party.length === 0) return fail("opponent party has no mon");

  const statuses = [
    slices.sideStatuses.u16le(0),
    slices.sideStatuses.u16le(2),
  ] as const;
  const trainerIds = !isTrainer
    ? []
    : twoOpponents
      ? [slices.opponentA.u16le(0), slices.opponentB.u16le(0)]
      : [slices.opponentA.u16le(0)];
  const tableless = (typeFlags & bits.tableless) !== 0;
  const spikesOffset =
    ctx.profile.constants.sideTimerSpikesOffset ??
    GEN3_CONSTANT_DEFAULTS.sideTimerSpikesOffset;
  return ok({
    kind: isTrainer ? "trainer" : "wild",
    format: isDouble ? "double" : "single",
    modes: [],
    turn: slices.turnCounter.u8(0) + 1,
    player: { active: playerActive, partner: null },
    opponent: {
      active: opponentActive,
      party,
      // The table-derived fields wait for `gen3Trainers.fill`, which the loop runs after its ROM read.
      trainers: trainerIds.map(
        (id): Trainer => ({
          id,
          classId: null,
          className: null,
          name: null,
          prizeMoney: null,
          items: null,
        }),
      ),
    },
    field: {
      weather: rules.weather(slices.weather.u16le(0)),
      terrain: terrain ? (rules.terrain?.value(terrain.u8(0)) ?? null) : null,
      sides: {
        player: side(statuses[0], slices.sideTimers, 0, spikesOffset, rules),
        opponent: side(statuses[1], slices.sideTimers, 1, spikesOffset, rules),
      },
    },
    ...(tableless && { tableDerived: false as const }),
    stale: staleBattler(slices),
  });
}

const probe: ResourceDecoder<Gen3Family, ProbeRegions, BattleProbe> = {
  regions: probeRegions,
  decode({ flag, outcome }) {
    return ok(
      flagSet(flag)
        ? { flag: "set" }
        : { flag: "clear", outcome: gen3Outcome(outcome.u8(0)) },
    );
  },
};

/**
 * The battle reader over the Gen 3 battle globals: `gMain.inBattle` as the flag, then the globals
 * while it is set (spec §6.4, §7.8). `gBattleOutcome` is read in the cycle the flag reads clear
 * because the globals stay stale after a battle.
 */
export function battleDecoder(rules: BattleRules): BattleDecoder<Gen3Family> {
  const frame: ResourceDecoder<Gen3Family, FrameRegions, BattleTick> = {
    regions: (profile) => frameRegions(profile, rules),
    decode(slices, ctx) {
      if (!flagSet(slices.flag))
        return ok({
          flag: "clear",
          outcome: gen3Outcome(slices.outcome.u8(0)),
        });
      return ok({ flag: "set", frame: decodeFrame(slices, ctx, rules) });
    },
  };
  return { probe, frame, trainers: rules.trainers };
}

export const gen3Battle = battleDecoder({
  typeFlags: {
    double: TYPE.double,
    trainer: TYPE.trainer,
    partner: TYPE.multi | TYPE.inGamePartner,
    twoOpponents: TYPE.twoOpponents,
    tableless: TABLELESS_TYPES,
  },
  weather,
  spikesLayers: (raw) => raw,
  typeOf,
  decodeStored: decodeBoxMon,
  decodeParty: decodePartyMon,
  trainers: gen3Trainers,
});
