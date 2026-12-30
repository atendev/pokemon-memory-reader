/** A synthetic Crystal US 1.1 game, written at the addresses its profile gives. */
import type { Domain } from "@pokemon-memory-reader/internal/memory";
import { region } from "../../src/format/regions";
import { builtinProfiles } from "../../src/profile/builtin";
import { loadProfiles } from "../../src/profile/registry";
import type { Profile } from "../../src/profile/schema";
import {
  battleMon,
  boxBytes,
  CYNDAQUIL,
  type Gen2MonSpec,
  partyBytes,
  text,
} from "./encode";

const found = loadProfiles({
  builtin: builtinProfiles,
  user: [],
}).registry.get("crystal-us-1.1");
if (found?.dataFormat !== "gen2") throw new Error("no Crystal profile");
export const crystal: Profile<"gen2"> = found;

export const RATTATA: Gen2MonSpec = {
  species: 19,
  nickname: "RATTATA",
  dvs: 0x9888,
};

export type Memory = Record<Domain, Uint8Array>;
type Name = keyof Profile<"gen2">["addresses"];

export function put(
  memory: Memory,
  name: Name,
  bytes: Uint8Array | number[],
  at = 0,
): void {
  const { at: address } = region(crystal.addresses[name], 1);
  if (!("domain" in address)) throw new Error(`${name} is a pointer`);
  memory[address.domain].set(bytes, address.offset + at);
}

export function crystalMemory(): Memory {
  const memory: Memory = {
    rom: new Uint8Array(0x200),
    wram: new Uint8Array(0x8000),
    ewram: new Uint8Array(0),
    iwram: new Uint8Array(0),
    hram: new Uint8Array(0x7f),
    sram: new Uint8Array(0x8000),
  };

  const party = partyBytes([CYNDAQUIL]);
  put(memory, "wPartyCount", party.count);
  put(memory, "wPartyMons", party.mons);

  put(memory, "wPlayerName", text("KRIS"));
  put(memory, "wPlayerID", [0xd4, 0x31]);
  put(memory, "wMoney", [0x01, 0x86, 0x9f]);
  put(memory, "wJohtoBadges", [0b0000_0101]);
  put(memory, "wKantoBadges", [0b1000_0000]);
  // New Bark Town is map 4 of group 24.
  put(memory, "wMapGroup", [24]);
  put(memory, "wMapNumber", [4]);
  put(memory, "wXCoord", [7]);
  put(memory, "wYCoord", [9]);
  put(memory, "wGameTimeHours", [0x01, 0x2c]);
  put(memory, "wGameTimeMinutes", [34]);
  put(memory, "wGameTimeSeconds", [56]);
  put(memory, "wGameTimeFrames", [7]);

  // Each list ends in 0xFF, past the counted entries.
  put(memory, "wNumItems", [1]);
  put(memory, "wItems", [0x12, 5, 0xff]);
  put(memory, "wNumKeyItems", [1]);
  put(memory, "wKeyItems", [0x07, 0xff]);
  put(memory, "wNumBalls", [1]);
  put(memory, "wBalls", [0x05, 3, 0xff]);
  put(memory, "wTMsHMs", [2], 0);
  put(memory, "wTMsHMs", [1], 50);

  // Box 2 is current. Its saved copy is older and must not show.
  put(memory, "wCurBox", [1]);
  put(memory, "wSavedAtLeastOnce", [1]);
  for (let i = 0; i < 14; i++) put(memory, "wBoxNames", text("BOX", 9), i * 9);
  put(memory, "sBox", boxBytes([RATTATA, { ...CYNDAQUIL, egg: true }]));
  put(memory, "sBox2", boxBytes([CYNDAQUIL]));
  put(memory, "sBox14", boxBytes([RATTATA]));
  return memory;
}

/** A trainer battle against two mons, with the second on the field. */
export function writeTrainerBattle(memory: Memory): void {
  const theirs = partyBytes([CYNDAQUIL, RATTATA]);
  put(memory, "wBattleMode", [2]);
  put(memory, "wOtherTrainerClass", [22]);
  put(memory, "wOtherTrainerID", [1]);
  put(memory, "wOTClassName", text("YOUNGSTER", 13));
  put(memory, "wEnemyTrainerItem1", [0, 0x12]);
  put(memory, "wCurBattleMon", [0]);
  put(memory, "wCurOTMon", [1]);
  put(memory, "wBattleMon", battleMon(CYNDAQUIL));
  put(memory, "wEnemyMon", battleMon(RATTATA, 0x08));
  put(memory, "wEnemyMonNickname", text("RATTATA"));
  put(memory, "wPlayerStatLevels", [8, 7, 6, 13, 1, 7, 9]);
  put(memory, "wEnemyStatLevels", [7, 7, 7, 7, 7, 7, 7]);
  put(memory, "wPlayerScreens", [0x10 | 0x01]);
  put(memory, "wEnemyScreens", [0x08 | 0x04]);
  put(memory, "wEnemySubStatus4", [0x02]);
  put(memory, "wEnemySubStatus5", [0x01]);
  put(memory, "wBattleWeather", [2]);
  put(memory, "wOTPartyCount", [2]);
  put(memory, "wOTPartyMons", theirs.mons);
}

export function writeWildBattle(memory: Memory): void {
  put(memory, "wBattleMode", [1]);
  put(memory, "wTempEnemyMonSpecies", [RATTATA.species]);
  put(memory, "wCurBattleMon", [0]);
  put(memory, "wBattleMon", battleMon(CYNDAQUIL));
  put(memory, "wEnemyMon", battleMon(RATTATA));
  put(memory, "wEnemyMonNickname", text("RATTATA"));
  put(memory, "wPlayerStatLevels", [7, 7, 7, 7, 7, 7, 7]);
  put(memory, "wEnemyStatLevels", [7, 7, 7, 7, 7, 7, 7]);
}
