import type { Party } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import { NAME_LENGTH, PARTY_MAX } from "../gb/mon";
import { type Region, region } from "../regions";
import { fail, ok, type ResourceDecoder } from "../types";
import { decodeMon } from "./mon";
import { EGG, LAST_SPECIES, PARTY_MON } from "./structs";

interface PartyRegions {
  readonly [name: string]: Region;
  readonly count: Region;
  readonly species: Region;
  readonly mons: Region;
  readonly otNames: Region;
  readonly nicknames: Region;
}

/**
 * The player's party: the count, the species list that marks eggs, then the structs with their name
 * buffers. Gen 2 has no party checksum, so a count above 6 or an impossible species inside the count
 * is what tells that the game is mid-write or the memory isn't a party.
 */
export const gen2Party: ResourceDecoder<
  Profile<"gen2">,
  PartyRegions,
  Party
> = {
  regions: ({ addresses }) => ({
    count: region(addresses.wPartyCount, 1),
    species: region(addresses.wPartySpecies, PARTY_MAX),
    mons: region(addresses.wPartyMons, PARTY_MAX * PARTY_MON.size),
    otNames: region(addresses.wPartyMonOTs, PARTY_MAX * NAME_LENGTH),
    nicknames: region(addresses.wPartyMonNicknames, PARTY_MAX * NAME_LENGTH),
  }),
  decode({ count, species, mons, otNames, nicknames }, ctx) {
    const size = count.u8(0);
    if (size > PARTY_MAX)
      return fail(`party count ${size} is above ${PARTY_MAX}`);
    const pokemon: Party["pokemon"] = [];
    for (let slot = 0; slot < size; slot++) {
      const mon = mons.sub(slot * PARTY_MON.size, PARTY_MON.size);
      const id = mon.u8(PARTY_MON.species);
      if (id === 0 || id > LAST_SPECIES)
        return fail(`party slot ${slot}: no species ${id}`);
      pokemon.push(
        decodeMon(
          mon,
          otNames.sub(slot * NAME_LENGTH, NAME_LENGTH),
          nicknames.sub(slot * NAME_LENGTH, NAME_LENGTH),
          species.u8(slot) === EGG,
          ctx,
        ),
      );
    }
    return ok({ pokemon });
  },
};
