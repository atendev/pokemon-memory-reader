import type { Decoder } from "../types";
import { gen2Bag } from "./bag";
import { gen2Battle } from "./battle";
import { gen2Boxes } from "./box";
import { gen2Party } from "./party";
import { gen2Player } from "./player";

export const gen2Decoder: Decoder<"gen2"> = {
  party: gen2Party,
  boxes: gen2Boxes,
  battle: gen2Battle,
  player: gen2Player,
  bag: gen2Bag,
};
