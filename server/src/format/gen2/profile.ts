import { z } from "zod";
import { anyAddress } from "../../profile/address";

const address = anyAddress("gb");

export const gen2Addresses = z.strictObject({
  wPartyCount: address,
  wPartySpecies: address,
  wPartyMons: address,
  wPartyMonOTs: address,
  wPartyMonNicknames: address,
});
