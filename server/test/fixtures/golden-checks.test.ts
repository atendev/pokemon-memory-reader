import { describe, expect, test } from "bun:test";
import { fixtureProfiles } from "../../src/fixture/decode";
import {
  hackRomFieldsFor,
  narrowToFixture,
  ROM_FIELDS,
  resolvePath,
  romDependentProblems,
  romFieldsFor,
  romSource,
  unresolvedProblems,
  verifiedProblems,
} from "../../src/fixture/golden-checks";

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
      "party.pokemon[0].level ",
      "party/pokemon",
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

  test("a path under a ROM field fails, since the field's value is what it verifies", () => {
    const deeper = {
      battle: { opponent: { trainers: [{ items: [1, 2] }] } },
    };
    expect(romSource("battle.opponent.trainers[0].items[0]")).not.toBeNull();
    expect(
      romDependentProblems(["battle.opponent.trainers[0].items[0]"], deeper),
    ).toHaveLength(1);
  });

  test("a path above ROM fields fails once for each one it covers", () => {
    for (const above of [
      "battle",
      "battle.opponent",
      "battle.opponent.trainers",
      "battle.opponent.trainers[0]",
      "battle.player.partner",
    ]) {
      const problems = romDependentProblems([above], resources);
      expect(problems.length, above).toBeGreaterThan(0);
      for (const problem of problems) expect(problem).toContain("which covers");
    }
    expect(
      romDependentProblems(["battle.opponent.trainers"], resources),
    ).toEqual([
      expect.stringContaining("battle.opponent.trainers[0].name, which comes"),
      expect.stringContaining(
        "battle.opponent.trainers[0].prizeMoney, which comes",
      ),
    ]);
  });

  test("a path above ROM fields passes when the golden holds none of them", () => {
    expect(romDependentProblems(["battle.active"], resources)).toEqual([]);
    expect(
      romDependentProblems(["battle"], { battle: { active: false } }),
    ).toEqual([]);
    expect(
      romDependentProblems(["battle.opponent.trainers[0].id"], resources),
    ).toEqual([]);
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

describe("a hack profile's ROM fields", () => {
  const hack = fixtureProfiles().get("radical-red-4.1");
  const golden = {
    party: { pokemon: [{ species: { id: 1, name: null }, level: 5 }] },
  };

  test("adds the fields of the tables the profile declares", () => {
    expect(
      verifiedProblems(
        ["party.pokemon[0].species.name"],
        golden,
        romFieldsFor(hack),
      ).join(),
    ).toContain("the species ROM table");
    expect(
      verifiedProblems(
        ["party.pokemon[0].species.id"],
        golden,
        romFieldsFor(hack),
      ),
    ).toEqual([]);
  });

  test("leaves an official profile's names verifiable", () => {
    expect(romFieldsFor(fixtureProfiles().get("emerald-us-1.0"))).toEqual(
      ROM_FIELDS,
    );
  });
});

describe("narrowing a path to what a fixture holds", () => {
  const hack = hackRomFieldsFor(fixtureProfiles().get("radical-red-4.1"));
  const resources = {
    party: {
      pokemon: [
        {
          species: { id: 1, name: null },
          moves: [{ id: 33, name: null, pp: 35, maxPp: null }, null],
        },
      ],
    },
    battle: { opponent: { trainers: [{ id: 5, name: null }] } },
  };
  const narrow = (path: string, fields = hack) =>
    narrowToFixture(path, resources, fields);

  test("a parent of a hack's ROM fields becomes the fields under it that a fixture holds", () => {
    expect(narrow("party.pokemon[0].moves")).toEqual([
      "party.pokemon[0].moves[0].id",
      "party.pokemon[0].moves[0].pp",
      "party.pokemon[0].moves[1]",
    ]);
  });

  test("leaves a ROM field named outright, and a path with nothing to narrow", () => {
    for (const path of [
      "party.pokemon[0].species.name",
      "party.pokemon[0].species.id",
      "battle.opponent.trainers[0]",
    ])
      expect(narrow(path)).toEqual([path]);
  });

  test("changes nothing for an official profile", () => {
    const emerald = romFieldsFor(fixtureProfiles().get("emerald-us-1.0"));
    expect(narrow("party.pokemon[0].moves", emerald)).toEqual([
      "party.pokemon[0].moves",
    ]);
  });
});
