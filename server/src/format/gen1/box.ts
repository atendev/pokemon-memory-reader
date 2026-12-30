import type { Box, Boxes } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import type { Bytes } from "../bytes";
import { NAME_LENGTH } from "../gb/mon";
import { type Region, region } from "../regions";
import { type BoxDecoder, type DecodeContext, ok } from "../types";
import { decodeBoxMon } from "./mon";
import { BOX } from "./structs";

/** Bit 7 of `wCurrentBoxNum` is set by the first box change, which also erases every saved box. */
const BOX_NUM_MASK = 0x7f;
const HAS_CHANGED_BOX = 0x80;

const savedName = (index: number) => `box${index}`;

const unreadableBox = (index: number): Box => ({
  index,
  name: null,
  wallpaper: null,
  readable: false,
  corruptSlots: [],
  slots: [],
});

const emptyBox = (index: number): Box => ({
  ...unreadableBox(index),
  readable: true,
  slots: Array<null>(BOX.slots).fill(null),
});

const unreadable = (): Boxes => ({
  currentBox: null,
  boxes: Array.from({ length: BOX.count }, (_, index) => unreadableBox(index)),
});

/**
 * The count byte says which slots hold a mon (spec §6.5, as amended by amendment 152 §1): a
 * withdrawal leaves the last mon's bytes behind. Gen 1 has no checksum, so a species with no
 * National Dex number is what reads as corrupt.
 */
function readBox(
  index: number,
  bytes: Bytes,
  ctx: DecodeContext<unknown>,
): Box {
  const count = bytes.u8(0);
  if (count > BOX.slots) return unreadableBox(index);
  const result = emptyBox(index);
  for (let slot = 0; slot < count; slot++) {
    const mon = bytes.sub(BOX.mons + slot * BOX.monSize, BOX.monSize);
    if (ctx.speciesData.dex(mon.u8(0)) === null) {
      result.corruptSlots.push(slot);
      continue;
    }
    result.slots[slot] = decodeBoxMon(
      mon,
      bytes.sub(BOX.otNames + slot * NAME_LENGTH, NAME_LENGTH),
      bytes.sub(BOX.nicknames + slot * NAME_LENGTH, NAME_LENGTH),
      ctx,
    );
  }
  return result;
}

/**
 * The PC: the current box from WRAM and the other eleven from SRAM, trusted as stored. Until the
 * first box change the saved boxes are empty, whatever SRAM holds. After it, a saved box that
 * can't be read, on an adapter with no SRAM, is unreadable on its own (spec §6.5). A current box
 * number past the last box means the memory isn't a game in progress.
 */
export const gen1Boxes: BoxDecoder<Profile<"gen1">> = {
  count: BOX.count,
  unreadable,
  optional: Array.from({ length: BOX.count }, (_, index) => savedName(index)),
  regions({ addresses }) {
    const saved = [
      addresses.sBox1,
      addresses.sBox2,
      addresses.sBox3,
      addresses.sBox4,
      addresses.sBox5,
      addresses.sBox6,
      addresses.sBox7,
      addresses.sBox8,
      addresses.sBox9,
      addresses.sBox10,
      addresses.sBox11,
      addresses.sBox12,
    ];
    return {
      number: region(addresses.wCurrentBoxNum, 1),
      current: region(addresses.wBoxCount, BOX.size),
      ...Object.fromEntries(
        saved.map((at, index): [string, Region] => [
          savedName(index),
          region(at, BOX.size),
        ]),
      ),
    };
  },
  decode(slices, ctx) {
    // `number` and `current` aren't optional, so the loop always passes them.
    const { number, current } = slices as { number: Bytes; current: Bytes };
    const currentBox = number.u8(0) & BOX_NUM_MASK;
    if (currentBox >= BOX.count) return ok(unreadable());
    const hasSaved = (number.u8(0) & HAS_CHANGED_BOX) !== 0;
    return ok({
      currentBox,
      boxes: Array.from({ length: BOX.count }, (_, index) => {
        if (index === currentBox) return readBox(index, current, ctx);
        if (!hasSaved) return emptyBox(index);
        const bytes = slices[savedName(index)];
        return bytes ? readBox(index, bytes, ctx) : unreadableBox(index);
      }),
    });
  },
};
