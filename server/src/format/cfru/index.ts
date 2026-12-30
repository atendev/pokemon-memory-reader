import type { Profile } from "../../profile/schema";
import { bagDecoder } from "../gen3/bag";
import { partyDecoder } from "../gen3/party";
import { gen3Player } from "../gen3/player";
import { at } from "../gen3/save";
import { BAG } from "../gen3/structs";
import type { Decoder } from "../types";
import { cfruBattle } from "./battle";
import { cfruBoxes } from "./box";
import { decodeCfruPartyMon } from "./mon";

/** CFRU's pockets sit back to back from the first slot, in our pocket order (amendment 143 part 5). */
const cfruBagDecoder = bagDecoder<Profile<"cfru">>(
  ({ addresses, bag }, index) =>
    at(
      addresses.sBagRegularItems,
      bag.pocketCapacities
        .slice(0, index)
        .reduce((sum, capacity) => sum + capacity * BAG.slotSize, 0),
    ),
);

export const cfruDecoder: Decoder<"cfru"> = {
  party: partyDecoder(decodeCfruPartyMon),
  boxes: cfruBoxes,
  battle: cfruBattle,
  player: gen3Player,
  bag: cfruBagDecoder,
};
