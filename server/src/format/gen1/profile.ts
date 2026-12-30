import { z } from "zod";
import { anyAddress } from "../../profile/address";

const address = anyAddress("gb");

export const gen1Addresses = z.strictObject({
  wPartyCount: address,
  wPartyMons: address,
  wPartyMonOT: address,
  wPartyMonNicks: address,
});
