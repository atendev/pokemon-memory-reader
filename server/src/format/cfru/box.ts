import type { Box, Boxes } from "@pokemon-memory-reader/api/schemas";
import { mapPointerValue } from "@pokemon-memory-reader/internal/memory";
import type { Profile } from "../../profile/schema";
import type { Bytes } from "../bytes";
import { at } from "../gen3/save";
import { STORAGE } from "../gen3/structs";
import { region } from "../regions";
import { type BoxDecoder, ok } from "../types";
import { BOX_RECORD, decodeCfruBoxMon } from "./mon";

const BOX_COUNT = 25;
const SLOTS = STORAGE.slotCount;
const BOX_SIZE = SLOTS * BOX_RECORD.size;

/** The boxes CFRU keeps outside `gPokemonStorage`, by their first box index (research 061). */
export const RUNS = { extra: 19, block1: 22, block2: 24 } as const;
/** Boxes 20-22 sit at a fixed engine address. */
const EXTRA_RUN_ADDRESS = 0x0203cb44;
const BLOCK1_OFFSET = 0x1f08;
const BLOCK2_OFFSET = 0xb0;

/** Offsets into `gPokemonStorage`. Boxes 15-25 keep their names backwards from box 1's. */
const NAMES = 0x8344;
const WALLPAPERS_1_TO_14 = 0x83c2;
const WALLPAPERS_15_TO_25 = 0x8128;
const ORIGINAL_BOXES = STORAGE.boxCount;

function unreadable(): Boxes {
  return {
    currentBox: null,
    boxes: Array.from({ length: BOX_COUNT }, (_, index) => ({
      index,
      name: null,
      wallpaper: null,
      readable: false,
      corruptSlots: [],
      slots: [],
    })),
  };
}

const nameOffset = (index: number) =>
  NAMES +
  (index < ORIGINAL_BOXES ? index : -(index - ORIGINAL_BOXES + 1)) *
    STORAGE.nameStride;

const wallpaperOffset = (index: number) =>
  index < ORIGINAL_BOXES
    ? WALLPAPERS_1_TO_14 + index
    : WALLPAPERS_15_TO_25 + index - ORIGINAL_BOXES;

/**
 * CFRU's 25 boxes of 58-byte records, in four runs of memory. Records have no checksum, so only a
 * bad egg makes a slot corrupt. A `currentBox` of 25 or more makes every box unreadable.
 */
export const cfruBoxes: BoxDecoder<Profile<"cfru">> = {
  count: BOX_COUNT,
  unreadable,
  regions({ addresses }) {
    const extra = mapPointerValue("gba", EXTRA_RUN_ADDRESS, null);
    if (!extra) throw new Error("CFRU box run address is unmapped");
    return {
      storage: region(addresses.gPokemonStorage, STORAGE.size),
      extra: region(extra, (RUNS.block1 - RUNS.extra) * BOX_SIZE),
      block1: region(
        at(addresses.gSaveBlock1, BLOCK1_OFFSET),
        (RUNS.block2 - RUNS.block1) * BOX_SIZE,
      ),
      block2: region(
        at(addresses.gSaveBlock2, BLOCK2_OFFSET),
        (BOX_COUNT - RUNS.block2) * BOX_SIZE,
      ),
    };
  },
  decode(slices, ctx) {
    // No region is optional, so the loop always passes all four.
    const { storage, extra, block1, block2 } = slices as Record<
      "storage" | "extra" | "block1" | "block2",
      Bytes
    >;
    const currentBox = storage.u8(STORAGE.currentBox);
    if (currentBox >= BOX_COUNT) return ok(unreadable());
    const recordsOf = (index: number): Bytes => {
      if (index >= RUNS.block2)
        return block2.sub((index - RUNS.block2) * BOX_SIZE, BOX_SIZE);
      if (index >= RUNS.block1)
        return block1.sub((index - RUNS.block1) * BOX_SIZE, BOX_SIZE);
      if (index >= RUNS.extra)
        return extra.sub((index - RUNS.extra) * BOX_SIZE, BOX_SIZE);
      return storage.sub(STORAGE.boxes + index * BOX_SIZE, BOX_SIZE);
    };
    const boxes: Box[] = [];
    for (let index = 0; index < BOX_COUNT; index++) {
      const records = recordsOf(index);
      const corruptSlots: number[] = [];
      const slots: Box["slots"] = [];
      for (let slot = 0; slot < SLOTS; slot++) {
        const decoded = decodeCfruBoxMon(
          records.sub(slot * BOX_RECORD.size, BOX_RECORD.size),
          ctx,
        );
        if (!decoded.ok) corruptSlots.push(slot);
        slots.push(decoded.ok ? decoded.value : null);
      }
      boxes.push({
        index,
        name: ctx.charmap.decode(
          storage.sub(nameOffset(index), STORAGE.nameStride),
          STORAGE.nameLength,
        ),
        wallpaper: storage.u8(wallpaperOffset(index)),
        readable: true,
        corruptSlots,
        slots,
      });
    }
    return ok({ currentBox, boxes });
  },
};
