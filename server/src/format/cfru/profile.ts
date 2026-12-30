import { z } from "zod";
import { staticAddress } from "../../profile/address";
import { gen3Addresses } from "../gen3/profile";

const gba = staticAddress("gba");

/**
 * Gen 3's addresses plus the two CFRU moves (amendment 143 parts 2 and 5). In CFRU
 * `gTrainerBattleOpponent_B` points at the storage of the script variable holding trainer B's ID,
 * and `sBagRegularItems` is the first slot of the bag, whose pockets sit back to back.
 */
export const cfruAddresses = gen3Addresses.extend({
  gTrainerBattleOpponent_B: gba,
  sBagRegularItems: gba,
});

/** The slot count of each pocket in game order. CFRU moved the bag out of save block 1, so it has no offsets. */
export const cfruBag = z
  .object({ pocketCapacities: z.array(z.int().min(1)).length(5) })
  .strict();
