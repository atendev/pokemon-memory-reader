import type { Box, Boxes } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import type { Bytes } from "../bytes";
import { NAME_LENGTH } from "../gb/mon";
import { type Region, region } from "../regions";
import { type BoxDecoder, type DecodeContext, ok } from "../types";
import { decodeBoxMon } from "./mon";
import { BOX } from "./structs";

/** Bit 7 of `wCurrentBoxNum` says the player has changed boxes before. */
const BOX_NUM_MASK = 0x7f;

const savedName = (index: number) => `box${index}`;

const box = (index: number, slots: Box["slots"] | null): Box => ({
  index,
  name: null,
  wallpaper: null,
  readable: slots !== null,
  corruptSlots: [],
  slots: slots ?? [],
});

const unreadable = (): Boxes => ({
  currentBox: null,
  boxes: Array.from({ length: BOX.count }, (_, index) => box(index, null)),
});

/**
 * Every slot by position, ignoring the count byte and the species list (spec §6.5). Gen 1 has no
 * checksum, so a species with no National Dex number is what reads as an empty slot.
 */
function slots(bytes: Bytes, ctx: DecodeContext<unknown>): Box["slots"] {
  return Array.from({ length: BOX.slots }, (_, slot) => {
    const mon = bytes.sub(BOX.mons + slot * BOX.monSize, BOX.monSize);
    if (ctx.speciesData.dex(mon.u8(0)) === null) return null;
    return decodeBoxMon(
      mon,
      bytes.sub(BOX.otNames + slot * NAME_LENGTH, NAME_LENGTH),
      bytes.sub(BOX.nicknames + slot * NAME_LENGTH, NAME_LENGTH),
      ctx,
    );
  });
}

/**
 * The PC: the current box from WRAM and the other eleven from SRAM, trusted as stored. A saved box
 * that can't be read, on an adapter with no SRAM, is unreadable on its own (spec §6.5). A current
 * box number past the last box means the memory isn't a game in progress.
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
    return ok({
      currentBox,
      boxes: Array.from({ length: BOX.count }, (_, index) => {
        const bytes = index === currentBox ? current : slices[savedName(index)];
        return box(index, bytes ? slots(bytes, ctx) : null);
      }),
    });
  },
};
