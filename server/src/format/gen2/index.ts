import type { Decoder } from "../types";
import { gen2Party } from "./party";

export const gen2Decoder: Decoder<"gen2"> = {
  party: gen2Party,
};
