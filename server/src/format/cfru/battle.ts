import type { BattleField } from "@pokemon-memory-reader/api/types";
import { mapPointerValue } from "@pokemon-memory-reader/internal/memory";
import { battleDecoder } from "../gen3/battle";
import type { Gen3Family } from "../gen3/save";
import { gen3Trainers } from "../gen3/trainers";
import type { TrainerFill } from "../types";
import { cfruTypeOf, decodeCfruPartyMon, decodeCfruStored } from "./mon";

/** `gBattleTypeFlags` bits (CFRU `include/constants/battle.h`, amendment 143 part 3). */
const TYPE = {
  double: 0x1,
  trainer: 0x8,
  partner: 0x40 | 0x400000,
  twoOpponents: 0x200000,
  /** Link, e-Reader, Trainer Tower and the frontier. */
  tableless: 0x2 | 0x800 | 0x80000 | 0x100 | 0x2000000 | 0x4000000,
} as const;

/** Frontier and raid trainers, which have no `gTrainers` row (CFRU `IsFrontierTrainerId`). */
const FRONTIER_TRAINERS = { first: 0x395, last: 0x399 } as const;

const BATTLE_CIRCUS = 0x8000;
const WEATHER = {
  rain: 0x1007,
  sandstorm: 0x4018,
  sun: 0x860,
  hail: 0x180,
} as const;

/** null for fog, strong winds and any other weather the API enum has no name for (amendment 143 part 4). */
function weather(raw: number): BattleField["weather"] {
  const bits = raw & ~BATTLE_CIRCUS;
  if (bits & WEATHER.rain) return "rain";
  if (bits & WEATHER.sandstorm) return "sandstorm";
  if (bits & WEATHER.sun) return "sun";
  if (bits & WEATHER.hail) return "hail";
  return bits === 0 ? "none" : null;
}

const TERRAINS = ["none", "electric", "grassy", "misty", "psychic"] as const;
/** A CFRU engine address, like the box run. */
const TERRAIN_ADDRESS = 0x0203e028;

const terrainAt = mapPointerValue("gba", TERRAIN_ADDRESS, null);
if (!terrainAt) throw new Error("CFRU terrain address is unmapped");

const trainers: TrainerFill<Gen3Family> = {
  ...gen3Trainers,
  rom(profile, frame) {
    const skipped = new Set(
      frame.opponent.trainers
        .filter(
          ({ id }) =>
            id >= FRONTIER_TRAINERS.first && id <= FRONTIER_TRAINERS.last,
        )
        .map(({ id }) => id),
    );
    return gen3Trainers.rom(profile, {
      ...frame,
      opponent: {
        ...frame.opponent,
        trainers: frame.opponent.trainers.filter(({ id }) => !skipped.has(id)),
      },
    });
  },
};

export const cfruBattle = battleDecoder({
  typeFlags: TYPE,
  weather,
  terrain: { at: terrainAt, value: (raw) => TERRAINS[raw] ?? null },
  // The higher bits hold Toxic Spikes, Stealth Rock and Sticky Web.
  spikesLayers: (raw) => raw & 0x03,
  typeOf: cfruTypeOf,
  decodeStored: decodeCfruStored,
  decodeParty: decodeCfruPartyMon,
  trainers,
});
