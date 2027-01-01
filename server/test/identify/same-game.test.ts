import { expect, test } from "bun:test";
import type { GameIdentity } from "../../src/identify/same-game";
import { sameGame } from "../../src/identify/same-game";

const HEADER = {
  platform: "gba",
  title: "POKEMON EMER",
  gameCode: "BPEE",
  revision: 0,
} as const;

const rom = (over: Partial<GameIdentity> = {}): GameIdentity => ({
  profileId: "emerald-us-1.0",
  sha1: null,
  crc32: "1f1c08fb",
  header: HEADER,
  contentName: null,
  romName: "Emerald",
  ...over,
});

test("an emulator switch to the same ROM is the same game, whichever signals each gives", () => {
  expect(sameGame(rom({ sha1: "aa" }), rom({ romName: null }))).toBe(true);
  expect(sameGame(rom(), rom({ crc32: null, contentName: "Emerald" }))).toBe(
    true,
  );
});

test("another ROM or another profile is another game", () => {
  expect(sameGame(rom(), rom({ crc32: "00000001" }))).toBe(false);
  expect(sameGame(rom(), rom({ profileId: "other" }))).toBe(false);
  expect(
    sameGame(
      rom({ crc32: null, contentName: "Emerald" }),
      rom({ crc32: null, contentName: "Hack" }),
    ),
  ).toBe(false);
});
