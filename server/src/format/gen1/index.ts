import type { Decoder } from "../types";
import { gen1Party } from "./party";

export const gen1Decoder: Decoder<"gen1"> = {
  party: gen1Party,
};
