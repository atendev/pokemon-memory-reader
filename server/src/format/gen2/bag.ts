import type { Bag, BagEntry } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import type { Bytes } from "../bytes";
import { type Region, region } from "../regions";
import { type DecodeContext, fail, ok, type ResourceDecoder } from "../types";
import { POCKETS } from "./structs";

interface BagRegions {
  readonly [name: string]: Region;
  readonly itemCount: Region;
  readonly items: Region;
  readonly keyItemCount: Region;
  readonly keyItems: Region;
  readonly ballCount: Region;
  readonly balls: Region;
  readonly tmhm: Region;
}

/**
 * A slot pocket: the counted entries of `stride` bytes, each an item ID and, for a two-byte entry,
 * a quantity. Key items store no quantity, so theirs is 1. null when the count is above capacity.
 */
function slots(
  count: Bytes,
  bytes: Bytes,
  stride: 1 | 2,
  capacity: number,
  ctx: DecodeContext<unknown>,
): BagEntry[] | null {
  const size = count.u8(0);
  if (size > capacity) return null;
  const entries: BagEntry[] = [];
  for (let slot = 0; slot < size; slot++) {
    const id = bytes.u8(slot * stride);
    if (id === 0) continue;
    entries.push({
      item: { id, name: ctx.names.items(id) },
      quantity: stride === 2 ? bytes.u8(slot * stride + 1) : 1,
    });
  }
  return entries;
}

/** `wTMsHMs` counts each TM and HM by its number, so a count of 0 means it is absent. */
function tmhm(counts: Bytes, ctx: DecodeContext<unknown>): BagEntry[] {
  return ctx.tmhmItems.flatMap((id, index) => {
    const count = counts.u8(index);
    if (count === 0) return [];
    return [
      {
        item: { id, name: ctx.names.items(id) },
        quantity: index < POCKETS.tms ? count : 1,
      },
    ];
  });
}

export const gen2Bag: ResourceDecoder<Profile<"gen2">, BagRegions, Bag> = {
  regions: ({ addresses }) => ({
    itemCount: region(addresses.wNumItems, 1),
    items: region(addresses.wItems, POCKETS.items * 2),
    keyItemCount: region(addresses.wNumKeyItems, 1),
    keyItems: region(addresses.wKeyItems, POCKETS.keyItems),
    ballCount: region(addresses.wNumBalls, 1),
    balls: region(addresses.wBalls, POCKETS.balls * 2),
    tmhm: region(addresses.wTMsHMs, POCKETS.tms + POCKETS.hms),
  }),
  decode(slices, ctx) {
    const items = slots(slices.itemCount, slices.items, 2, POCKETS.items, ctx);
    const keyItems = slots(
      slices.keyItemCount,
      slices.keyItems,
      1,
      POCKETS.keyItems,
      ctx,
    );
    const balls = slots(slices.ballCount, slices.balls, 2, POCKETS.balls, ctx);
    if (!items || !keyItems || !balls)
      return fail("a pocket's count is above its capacity");
    return ok({
      pockets: [
        { id: "items", capacity: POCKETS.items, items },
        { id: "keyItems", capacity: POCKETS.keyItems, items: keyItems },
        { id: "balls", capacity: POCKETS.balls, items: balls },
        {
          id: "tmhm",
          capacity: POCKETS.tms + POCKETS.hms,
          items: tmhm(slices.tmhm, ctx),
        },
      ],
    });
  },
};
