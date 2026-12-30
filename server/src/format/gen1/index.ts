import type { Decoder } from "../types";
import { gen1Bag } from "./bag";
import { gen1Battle } from "./battle";
import { gen1Boxes } from "./box";
import { gen1Party } from "./party";
import { gen1Player } from "./player";

export const gen1Decoder: Decoder<"gen1"> = {
  party: gen1Party,
  boxes: gen1Boxes,
  battle: gen1Battle,
  player: gen1Player,
  bag: gen1Bag,
};
