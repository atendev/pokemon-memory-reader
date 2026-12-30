/** A synthetic Red US game, written at the addresses its profile gives. */
import type { Domain } from "@pokemon-memory-reader/internal/memory";
import { region } from "../../src/format/regions";
import { builtinProfiles } from "../../src/profile/builtin";
import { loadProfiles } from "../../src/profile/registry";
import type { Profile } from "../../src/profile/schema";
import {
  battleMon,
  boxBytes,
  CHARMANDER,
  type Gen1MonSpec,
  partyBytes,
  text,
} from "./encode";

export const { registry } = loadProfiles({
  builtin: builtinProfiles,
  user: [],
});

const found = registry.get("red-us-1.0");
if (found?.dataFormat !== "gen1") throw new Error("no Red profile");
export const red: Profile<"gen1"> = found;

export const RATTATA: Gen1MonSpec = {
  ...CHARMANDER,
  species: 165,
  nickname: "RATTATA",
  otName: "BROCK",
  hp: 12,
  types: [0, 0],
  moves: [33, 39, 0, 0],
  level: 4,
  stats: [15, 9, 8, 12, 8],
  dvs: 0x9888,
};

export type Memory = Record<Domain, Uint8Array>;
type Name = keyof Profile<"gen1">["addresses"];

export function put(
  memory: Memory,
  name: Name,
  bytes: Uint8Array | number[],
  at = 0,
): void {
  const { at: address } = region(red.addresses[name], 1);
  if (!("domain" in address)) throw new Error(`${name} is a pointer`);
  memory[address.domain].set(bytes, address.offset + at);
}

export function redMemory(): Memory {
  const rom = new Uint8Array(0x200);
  rom.set(new TextEncoder().encode("POKEMON RED"), 0x134);
  rom.set([0x91, 0xe6], 0x14e);
  const memory: Memory = {
    rom,
    wram: new Uint8Array(0x2000),
    ewram: new Uint8Array(0),
    iwram: new Uint8Array(0),
    hram: new Uint8Array(0x7f),
    sram: new Uint8Array(0x8000),
  };

  const party = partyBytes([CHARMANDER]);
  put(memory, "wPartyCount", party.count);
  put(memory, "wPartyMons", party.mons);
  put(memory, "wPartyMonOT", party.otNames);
  put(memory, "wPartyMonNicks", party.nicknames);

  put(memory, "wPlayerName", text("ASH"));
  put(memory, "wPlayerID", [0xd4, 0x31]);
  put(memory, "wPlayerMoney", [0x01, 0x23, 0x45]);
  put(memory, "wObtainedBadges", [0b0000_0101]);
  put(memory, "wCurMap", [1]);
  put(memory, "wXCoord", [7]);
  put(memory, "wYCoord", [9]);
  put(memory, "wPlayTimeHours", [12]);
  put(memory, "wPlayTimeMinutes", [34]);
  put(memory, "wPlayTimeSeconds", [56]);
  put(memory, "wPlayTimeFrames", [7]);

  // Two items, then a pair the game left behind.
  put(memory, "wNumBagItems", [2]);
  put(memory, "wBagItems", [4, 5, 196, 1, 1, 9, 0xff]);

  // Box 2 is current. Its SRAM copy is older and must not show.
  put(memory, "wCurrentBoxNum", [0x80 | 1]);
  put(memory, "wBoxCount", boxBytes([RATTATA, null, CHARMANDER]));
  put(memory, "sBox2", boxBytes([CHARMANDER]));
  put(memory, "sBox12", boxBytes([RATTATA]));
  return memory;
}

/** A trainer battle against two mons, with the second on the field. */
export function writeTrainerBattle(memory: Memory): void {
  const theirs = partyBytes([{ ...CHARMANDER, hp: 20 }, RATTATA]);
  put(memory, "wIsInBattle", [2]);
  put(memory, "wBattleType", [0]);
  put(memory, "wTrainerClass", [34]);
  put(memory, "wTrainerNo", [1]);
  put(memory, "wTrainerName", text("BROCK", 13));
  put(memory, "wPlayerMonNumber", [0]);
  put(memory, "wBattleMon", battleMon(CHARMANDER));
  put(memory, "wEnemyMon", battleMon({ ...RATTATA, hp: 7, status: 0x08 }, 1));
  put(memory, "wEnemyMonNick", text("RATTATA"));
  put(memory, "wPlayerMonStatMods", [8, 7, 6, 13, 1, 7]);
  put(memory, "wEnemyMonStatMods", [7, 7, 7, 7, 7, 7]);
  put(memory, "wPlayerBattleStatus3", [0x04]);
  put(memory, "wEnemyBattleStatus3", [0x01 | 0x02]);
  put(memory, "wEnemyPartyCount", [2]);
  put(memory, "wEnemyMons", theirs.mons);
}

export function writeWildBattle(memory: Memory): void {
  put(memory, "wIsInBattle", [1]);
  // A random encounter names its species here and nowhere else.
  put(memory, "wEnemyMonSpecies2", [RATTATA.species]);
  put(memory, "wPlayerMonNumber", [0]);
  put(memory, "wBattleMon", battleMon(CHARMANDER));
  put(memory, "wEnemyMon", battleMon(RATTATA, RATTATA.level));
  put(memory, "wEnemyMonNick", text("RATTATA"));
  put(memory, "wPlayerMonStatMods", [7, 7, 7, 7, 7, 7]);
  put(memory, "wEnemyMonStatMods", [7, 7, 7, 7, 7, 7]);
}
