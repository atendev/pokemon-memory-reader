import type { Party } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import { NAME_LENGTH, PARTY_MAX } from "../gb/mon";
import { type Region, region } from "../regions";
import { fail, ok, type ResourceDecoder } from "../types";
import { decodeMon } from "./mon";
import { PARTY_MON } from "./structs";

interface PartyRegions {
  readonly [name: string]: Region;
  readonly count: Region;
  readonly mons: Region;
  readonly otNames: Region;
  readonly nicknames: Region;
}

/**
 * The player's party: the count byte, then that many structs with their name buffers. Gen 1 has no
 * checksum, so a count above 6 or an empty species inside the count is what tells that the game is
 * mid-write or the memory isn't a party.
 */
export const gen1Party: ResourceDecoder<
  Profile<"gen1">,
  PartyRegions,
  Party
> = {
  regions: ({ addresses }) => ({
    count: region(addresses.wPartyCount, 1),
    mons: region(addresses.wPartyMons, PARTY_MAX * PARTY_MON.size),
    otNames: region(addresses.wPartyMonOT, PARTY_MAX * NAME_LENGTH),
    nicknames: region(addresses.wPartyMonNicks, PARTY_MAX * NAME_LENGTH),
  }),
  decode({ count, mons, otNames, nicknames }, ctx) {
    const size = count.u8(0);
    if (size > PARTY_MAX)
      return fail(`party count ${size} is above ${PARTY_MAX}`);
    const pokemon: Party["pokemon"] = [];
    for (let slot = 0; slot < size; slot++) {
      const mon = mons.sub(slot * PARTY_MON.size, PARTY_MON.size);
      const species = mon.u8(PARTY_MON.species);
      if (species === 0 || species === 0xff)
        return fail(`party slot ${slot}: empty species ${species}`);
      pokemon.push(
        decodeMon(
          mon,
          otNames.sub(slot * NAME_LENGTH, NAME_LENGTH),
          nicknames.sub(slot * NAME_LENGTH, NAME_LENGTH),
          ctx,
        ),
      );
    }
    return ok({ pokemon });
  },
};
