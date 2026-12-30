import { expect, test } from "bun:test";
import { builtinProfiles } from "../server/src/profile/builtin";
import {
  syntheticProfile,
  syntheticRom,
} from "../server/test/support/synthetic-rom";
import type { ShippedProfile } from "./generate-profiles/gate";
import { locationProblems } from "./generate-profiles/rom-locations";

const profile = syntheticProfile({
  fixture: "none",
}) as unknown as ShippedProfile;
const profiles = [...(builtinProfiles as ShippedProfile[]), profile];
const expected = {
  count: 3,
  names: { 0: "Pallet Town", 2: "Pewter City" },
};

const problems = (want: typeof expected, rom = syntheticRom().rom) =>
  locationProblems(profile, profiles, rom, want);

test("passes a ROM whose location table loads with the expected names", async () => {
  expect(await problems(expected)).toEqual([]);
});

test("reports each name and the count that differ", async () => {
  expect(
    await problems({ count: 4, names: { 0: "Pallet Town", 2: "Oak" } }),
  ).toEqual([
    "3 location names loaded, expected 4",
    "location 2 is Pewter City, expected Oak",
  ]);
});

test("reports a table that doesn't load", async () => {
  const { rom } = syntheticRom();
  rom.fill(0, 0x3800, 0x3804);
  expect((await problems(expected, rom))[0]).toBe(
    "names.locations is unavailable, expected rom",
  );
});
