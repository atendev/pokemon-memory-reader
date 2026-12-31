import type { Player } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import { BADGE_NAMES } from "../../reference/badges";
import { NAME_LENGTH } from "../gb/mon";
import { settledTime } from "../play-time";
import { type Region, region } from "../regions";
import { fail, ok, type ResourceDecoder } from "../types";

interface PlayerRegions {
  readonly [name: string]: Region;
  readonly name: Region;
  readonly id: Region;
  readonly money: Region;
  readonly johtoBadges: Region;
  readonly kantoBadges: Region;
  readonly mapGroup: Region;
  readonly mapNumber: Region;
  readonly x: Region;
  readonly y: Region;
  readonly hours: Region;
  readonly minutes: Region;
  readonly seconds: Region;
  readonly frames: Region;
}

/**
 * The player, from single WRAM values. Money is a binary integer, and the map section is the map
 * header's landmark, from reference data since Gold and Silver keep none in RAM (amendment 017 §4).
 */
export const gen2Player: ResourceDecoder<
  Profile<"gen2">,
  PlayerRegions,
  Player
> = {
  regions: ({ addresses }) => ({
    name: region(addresses.wPlayerName, NAME_LENGTH),
    id: region(addresses.wPlayerID, 2),
    money: region(addresses.wMoney, 3),
    johtoBadges: region(addresses.wJohtoBadges, 1),
    kantoBadges: region(addresses.wKantoBadges, 1),
    mapGroup: region(addresses.wMapGroup, 1),
    mapNumber: region(addresses.wMapNumber, 1),
    x: region(addresses.wXCoord, 1),
    y: region(addresses.wYCoord, 1),
    hours: region(addresses.wGameTimeHours, 2),
    minutes: region(addresses.wGameTimeMinutes, 1),
    seconds: region(addresses.wGameTimeSeconds, 1),
    frames: region(addresses.wGameTimeFrames, 1),
  }),
  decode(slices, ctx) {
    const minutes = settledTime(slices.minutes.u8(0));
    const seconds = settledTime(slices.seconds.u8(0));
    const frames = settledTime(slices.frames.u8(0));
    if (minutes > 59 || seconds > 59 || frames > 59)
      return fail(`play time ${minutes}:${seconds}:${frames} is out of range`);
    const badges = slices.johtoBadges.u8(0) | (slices.kantoBadges.u8(0) << 8);
    const names =
      ctx.profile.kind === "official"
        ? BADGE_NAMES[ctx.profile.artVersion]
        : undefined;
    const mapGroup = slices.mapGroup.u8(0);
    const mapNumber = slices.mapNumber.u8(0);
    const section = ctx.mapSection(mapNumber, mapGroup);
    return ok({
      name: ctx.charmap.decode(slices.name),
      trainerId: slices.id.u16be(0),
      secretId: null,
      money: slices.money.u8(0) * 0x10000 + slices.money.u16be(1),
      badges: Array.from({ length: 16 }, (_, id) => ({
        id,
        name: names?.[id] ?? null,
        obtained: (badges & (1 << id)) !== 0,
      })),
      location: {
        mapGroup,
        mapNumber,
        x: slices.x.u8(0),
        y: slices.y.u8(0),
        section:
          section === null
            ? null
            : { id: section, name: ctx.names.locations(section) },
      },
      playTime: { hours: slices.hours.u16be(0), minutes, seconds, frames },
    });
  },
};
