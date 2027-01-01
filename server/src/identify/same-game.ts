import { isDeepStrictEqual } from "node:util";
import type { GameInfo } from "../adapter/types";
import type { RomHeader } from "../profile/registry";
import type { Profile } from "../profile/schema";

/** What tells one identified game from another across reconnects and emulator switches (spec §7.8). */
export interface GameIdentity {
  readonly profileId: Profile["id"];
  readonly sha1: string | null;
  readonly crc32: string | null;
  readonly header: RomHeader | null;
  readonly contentName: string | null;
  readonly romName: string | null;
}

export const gameIdentity = (
  game: GameInfo,
  profile: Profile,
  header: RomHeader | null,
): GameIdentity => ({
  profileId: profile.id,
  sha1: game.sha1?.toLowerCase() ?? null,
  crc32: game.crc32?.toLowerCase() ?? null,
  header,
  contentName: game.contentName ?? null,
  romName: game.romName,
});

/**
 * A hash both sides have decides. Without one the headers do, and the content names where both
 * emulators give one. Two emulators don't have to offer the same signals for one ROM.
 */
export function sameGame(a: GameIdentity, b: GameIdentity): boolean {
  if (a.profileId !== b.profileId) return false;
  if (a.sha1 !== null && b.sha1 !== null) return a.sha1 === b.sha1;
  if (a.crc32 !== null && b.crc32 !== null) return a.crc32 === b.crc32;
  if (a.header !== null && b.header !== null)
    return (
      isDeepStrictEqual(a.header, b.header) &&
      (a.contentName === null ||
        b.contentName === null ||
        a.contentName === b.contentName)
    );
  return a.contentName === b.contentName && a.romName === b.romName;
}
