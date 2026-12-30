import type { Profile } from "../../profile/schema";

/** The profiles whose saves and battle globals are laid out as Gen 3's. */
export type Gen3Family = Profile<"gen3"> | Profile<"cfru">;

/** The profile's address moved by `add` bytes. A pointer entry adds to its target offset. */
export const at = (
  address: Profile<"gen3">["addresses"]["gSaveBlock1"],
  add: number,
) => ({ ...address, offset: address.offset + add }) as typeof address;
