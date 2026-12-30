import type { Bag, BagEntry } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import { type Region, region } from "../regions";
import { fail, ok, type ResourceDecoder } from "../types";
import { BAG_CAPACITY } from "./structs";

interface BagRegions {
  readonly [name: string]: Region;
  readonly count: Region;
  readonly items: Region;
}

/**
 * The one Gen 1 pocket: a count, then (item ID, quantity) pairs. The game shifts the list down
 * and leaves old pairs past the end, so only the counted pairs are items.
 */
export const gen1Bag: ResourceDecoder<Profile<"gen1">, BagRegions, Bag> = {
  regions: ({ addresses }) => ({
    count: region(addresses.wNumBagItems, 1),
    items: region(addresses.wBagItems, BAG_CAPACITY * 2),
  }),
  decode({ count, items }, ctx) {
    const size = count.u8(0);
    if (size > BAG_CAPACITY)
      return fail(`bag count ${size} is above ${BAG_CAPACITY}`);
    const entries: BagEntry[] = [];
    for (let slot = 0; slot < size; slot++) {
      const id = items.u8(slot * 2);
      if (id === 0) continue;
      entries.push({
        item: { id, name: ctx.names.items(id) },
        quantity: items.u8(slot * 2 + 1),
      });
    }
    return ok({
      pockets: [{ id: "items", capacity: BAG_CAPACITY, items: entries }],
    });
  },
};
