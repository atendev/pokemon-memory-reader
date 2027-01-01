import type { BattleOutcome } from "@pokemon-memory-reader/api/types";
import type { BattleTick } from "../../resource/battle-tracker";

/** Bits 6 and 7 of Gen 2's `wBattleResult` mean a caught Celebi and a full box. */
const RESULT_MASK = 0x3f;
const WIN = 0;
const LOSE = 1;
const DRAW = 2;

/**
 * The tick for `wBattleResult`, read in the cycle the in-battle flag reads clear. The games leave
 * it at WIN when a wild mon is caught or flees some other way, so a wild battle counts as won only
 * with the wild mon at 0 HP. `wildDraw` is what DRAW means against a wild mon. A soft reset clears
 * work RAM, which reads as a WIN at 0 HP, and only the enemy species tells it apart.
 */
export function gbClear(
  result: number,
  enemySpecies: number,
  enemyHp: number,
  wildDraw: BattleOutcome,
): Extract<BattleTick, { readonly flag: "clear" }> {
  if (enemySpecies === 0) return { flag: "clear", outcome: "unknown" };
  switch (result & RESULT_MASK) {
    case WIN:
      return {
        flag: "clear",
        outcome: "won",
        wildOutcome: enemyHp === 0 ? "won" : "unknown",
      };
    case LOSE:
      return { flag: "clear", outcome: "lost" };
    case DRAW:
      return { flag: "clear", outcome: "drew", wildOutcome: wildDraw };
    default:
      return { flag: "clear", outcome: "unknown" };
  }
}
