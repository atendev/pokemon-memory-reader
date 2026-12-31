import type { Player } from "@pokemon-memory-reader/api/schemas";
import type { Profile } from "../../profile/schema";
import { BADGE_NAMES } from "../../reference/badges";
import type { Bytes } from "../bytes";
import { NAME_LENGTH } from "../gb/mon";
import { settledTime } from "../play-time";
import { type Region, region } from "../regions";
import { fail, ok, type ResourceDecoder } from "../types";

interface PlayerRegions {
  readonly [name: string]: Region;
  readonly name: Region;
  readonly id: Region;
  readonly money: Region;
  readonly badges: Region;
  readonly map: Region;
  readonly x: Region;
  readonly y: Region;
  readonly hours: Region;
  readonly minutes: Region;
  readonly seconds: Region;
  readonly frames: Region;
}

const MONEY_SIZE = 3;

/** Two decimal digits per byte, most significant first. A nibble above 9 isn't money (amendment 017 §2). */
function bcd(bytes: Bytes): number | null {
  let value = 0;
  for (let i = 0; i < bytes.length; i++) {
    const high = bytes.u8(i) >> 4;
    const low = bytes.u8(i) & 0x0f;
    if (high > 9 || low > 9) return null;
    value = value * 100 + high * 10 + low;
  }
  return value;
}

/**
 * The player, from single WRAM values. The map section is the town map's entry for the map, from
 * reference data (amendment 017 §4).
 */
export const gen1Player: ResourceDecoder<
  Profile<"gen1">,
  PlayerRegions,
  Player
> = {
  regions: ({ addresses }) => ({
    name: region(addresses.wPlayerName, NAME_LENGTH),
    id: region(addresses.wPlayerID, 2),
    money: region(addresses.wPlayerMoney, MONEY_SIZE),
    badges: region(addresses.wObtainedBadges, 1),
    map: region(addresses.wCurMap, 1),
    x: region(addresses.wXCoord, 1),
    y: region(addresses.wYCoord, 1),
    hours: region(addresses.wPlayTimeHours, 1),
    minutes: region(addresses.wPlayTimeMinutes, 1),
    seconds: region(addresses.wPlayTimeSeconds, 1),
    frames: region(addresses.wPlayTimeFrames, 1),
  }),
  decode(slices, ctx) {
    const money = bcd(slices.money);
    if (money === null) return fail("money is not binary-coded decimal");
    const minutes = settledTime(slices.minutes.u8(0));
    const seconds = settledTime(slices.seconds.u8(0));
    const frames = settledTime(slices.frames.u8(0));
    if (minutes > 59 || seconds > 59 || frames > 59)
      return fail(`play time ${minutes}:${seconds}:${frames} is out of range`);
    const badges = slices.badges.u8(0);
    const names =
      ctx.profile.kind === "official"
        ? BADGE_NAMES[ctx.profile.artVersion]
        : undefined;
    const mapNumber = slices.map.u8(0);
    const section = ctx.mapSection(mapNumber);
    return ok({
      name: ctx.charmap.decode(slices.name),
      trainerId: slices.id.u16be(0),
      secretId: null,
      money,
      badges: Array.from({ length: 8 }, (_, id) => ({
        id,
        name: names?.[id] ?? null,
        obtained: (badges & (1 << id)) !== 0,
      })),
      location: {
        mapGroup: null,
        mapNumber,
        x: slices.x.u8(0),
        y: slices.y.u8(0),
        section:
          section === null
            ? null
            : { id: section, name: ctx.names.locations(section) },
      },
      playTime: { hours: slices.hours.u8(0), minutes, seconds, frames },
    });
  },
};
