import { describe, expect, test } from "bun:test";
import {
  resolvePath,
  romDependentProblems,
  romSource,
  unresolvedProblems,
  verifiedProblems,
} from "../support/golden-checks";

const resources = {
  party: { pokemon: [{ level: 8, heldItem: null }] },
  battle: {
    active: true,
    player: { partner: { name: null, classId: null } },
    opponent: { trainers: [{ id: 5, name: null, prizeMoney: null }] },
  },
};

describe("resolvePath", () => {
  test("follows keys and indexes, and says where a path stops", () => {
    expect(resolvePath(resources, "party.pokemon[0].level")).toEqual({
      found: true,
      value: 8,
    });
    expect(resolvePath(resources, "party.pokemon[0].heldItem")).toEqual({
      found: true,
      value: null,
    });
    expect(resolvePath(resources, "party.pokemon[1].level").found).toBe(false);
    expect(resolvePath(resources, "party.nope").found).toBe(false);
    expect(resolvePath(resources, "party.pokemon.level").found).toBe(false);
    expect(resolvePath(resources, "battle.active.deeper").found).toBe(false);
    for (const bad of [
      "",
      ".party",
      "party..pokemon",
      "party.pokemon[]",
      "party[0",
      "party pokemon!",
    ])
      expect(resolvePath(resources, bad).found, bad).toBe(false);
  });
});

describe("the ROM-dependent field list", () => {
  test("trainer fields count wherever the battle resource holds a trainer", () => {
    for (const path of [
      "battle.opponent.trainers[0].name",
      "battle.opponent.trainers[12].prizeMoney",
      "battle.player.partner.classId",
      "battle.lastBattle.trainers[1].items",
    ])
      expect(romSource(path), path).not.toBeNull();
  });

  test("the trainer id and non-ROM fields don't", () => {
    for (const path of [
      "battle.opponent.trainers[0].id",
      "party.pokemon[0].level",
      "battle.opponent.trainersX[0].name",
      "battle.opponentXtrainers[0].name",
    ])
      expect(romSource(path), path).toBeNull();
  });

  test("a ROM-dependent null on the verified list fails, and the message says it is null", () => {
    expect(
      romDependentProblems(["battle.opponent.trainers[0].name"], resources),
    ).toEqual([
      expect.stringMatching(
        /battle\.opponent\.trainers\[0\]\.name.*ROM.*is null in the golden/,
      ),
    ]);
  });

  test("a ROM-dependent field fails even with a value, or when the golden lacks it", () => {
    const [withValue] = romDependentProblems(
      ["battle.opponent.trainers[0].name"],
      { battle: { opponent: { trainers: [{ name: "BOB" }] } } },
    );
    expect(withValue).toContain("has a value in the golden");
    const [absent] = romDependentProblems(
      ["battle.opponent.trainers[3].name"],
      resources,
    );
    expect(absent).toContain("isn't in the golden");
  });

  test("a verified field that is null for another reason passes", () => {
    expect(verifiedProblems(["party.pokemon[0].heldItem"], resources)).toEqual(
      [],
    );
  });
});

describe("unresolved paths", () => {
  test("a verified path with nothing behind it fails", () => {
    expect(
      unresolvedProblems(
        ["party.pokemon[0].level", "party.pokemon[0].levle"],
        resources,
      ),
    ).toEqual([
      "the verified list names party.pokemon[0].levle, which isn't in the golden's resources",
    ]);
  });

  test("a ROM path is reported once, as ROM-dependent", () => {
    expect(
      verifiedProblems(["battle.opponent.trainers[9].name"], resources),
    ).toHaveLength(1);
  });
});
