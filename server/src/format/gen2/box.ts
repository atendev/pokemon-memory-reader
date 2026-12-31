import type { Box, Boxes } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import type { Bytes } from "../bytes";
import { NAME_LENGTH } from "../gb/mon";
import { type Region, region } from "../regions";
import { type BoxDecoder, type DecodeContext, ok } from "../types";
import { decodeBoxMon } from "./mon";
import { BOX, BOX_NAME_LENGTH, EGG, LAST_SPECIES, PARTY_MON } from "./structs";

const savedName = (index: number) => `box${index}`;

const unreadableBox = (index: number, name: string | null): Box => ({
  index,
  name,
  wallpaper: null,
  readable: false,
  corruptSlots: [],
  slots: [],
});

const emptyBox = (index: number, name: string | null): Box => ({
  ...unreadableBox(index, name),
  readable: true,
  slots: Array<null>(BOX.slots).fill(null),
});

const unreadable = (): Boxes => ({
  currentBox: null,
  boxes: Array.from({ length: BOX.count }, (_, index) =>
    unreadableBox(index, null),
  ),
});

/**
 * The count byte says which slots hold a mon (amendment 152 §1): a withdrawal leaves the last
 * mon's bytes behind. Gen 2 boxes have no checksum, so an impossible species is what reads as
 * corrupt. The species list only marks eggs.
 */
function readBox(
  empty: Box,
  bytes: Bytes,
  ctx: DecodeContext<Profile<"gen2">>,
): Box {
  const count = bytes.u8(0);
  if (count > BOX.slots) return unreadableBox(empty.index, empty.name);
  for (let slot = 0; slot < count; slot++) {
    const mon = bytes.sub(BOX.mons + slot * BOX.monSize, BOX.monSize);
    const id = mon.u8(PARTY_MON.species);
    if (id === 0 || id > LAST_SPECIES) {
      empty.corruptSlots.push(slot);
      continue;
    }
    empty.slots[slot] = decodeBoxMon(
      mon,
      bytes.sub(BOX.otNames + slot * NAME_LENGTH, NAME_LENGTH),
      bytes.sub(BOX.nicknames + slot * NAME_LENGTH, NAME_LENGTH),
      bytes.u8(BOX.species + slot) === EGG,
      ctx,
    );
  }
  return empty;
}

/**
 * The PC: the current box from `sBox` and the other thirteen from their saved copies, both in SRAM
 * and trusted as stored. Until the first save the saved boxes are empty, whatever SRAM holds. A box
 * that can't be read, on an adapter with no SRAM, is unreadable on its own (amendment 152 §2-§4).
 */
export const gen2Boxes: BoxDecoder<Profile<"gen2">> = {
  count: BOX.count,
  unreadable,
  optional: [
    "current",
    ...Array.from({ length: BOX.count }, (_, index) => savedName(index)),
  ],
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
      addresses.sBox13,
      addresses.sBox14,
    ];
    return {
      number: region(addresses.wCurBox, 1),
      names: region(addresses.wBoxNames, BOX.count * BOX_NAME_LENGTH),
      hasSaved: region(addresses.wSavedAtLeastOnce, 1),
      current: region(addresses.sBox, BOX.size),
      ...Object.fromEntries(
        saved.map((at, index): [string, Region] => [
          savedName(index),
          region(at, BOX.size),
        ]),
      ),
    };
  },
  decode(slices, ctx) {
    // These three aren't optional, so the loop always passes them.
    const { number, names, hasSaved } = slices as {
      number: Bytes;
      names: Bytes;
      hasSaved: Bytes;
    };
    const currentBox = number.u8(0);
    if (currentBox >= BOX.count) return ok(unreadable());
    const saved = hasSaved.u8(0) !== 0;
    return ok({
      currentBox,
      boxes: Array.from({ length: BOX.count }, (_, index) => {
        const name =
          ctx.charmap.decode(
            names.sub(index * BOX_NAME_LENGTH, BOX_NAME_LENGTH),
          ) || null;
        const empty = emptyBox(index, name);
        if (index !== currentBox && !saved) return empty;
        const bytes =
          slices[index === currentBox ? "current" : savedName(index)];
        return bytes ? readBox(empty, bytes, ctx) : unreadableBox(index, name);
      }),
    });
  },
};
