import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Domain } from "@pokemon-memory-reader/internal/memory";
import { runCapture } from "../../src/fixture/capture-cli";
import { fromBase64, loadFixture } from "../../src/fixture/file";
import { loadGolden } from "../../src/fixture/golden";
import { frameStates, loadSequence } from "../../src/fixture/sequence";
import {
  boxBytes,
  CHARMANDER,
  partyBytes as gen1Party,
  text,
} from "../gen1/encode";
import { put, redMemory, writeTrainerBattle } from "../gen1/memory";
import {
  CYNDAQUIL,
  boxBytes as gen2Box,
  partyBytes as gen2Party,
  text as gen2Text,
} from "../gen2/encode";
import {
  crystalMemory,
  put as putCrystal,
  writeTrainerBattle as writeCrystalBattle,
} from "../gen2/memory";

const OWNER = "ASH";
const OWNER_ID = 54321;
const ID_BYTES = [OWNER_ID >> 8, OWNER_ID & 0xff];
const NAME_BYTES = [...text(OWNER).subarray(0, OWNER.length)];

let out: string;
let lines: string[];

beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), "anonymize-gb-"));
  lines = [];
});

afterEach(() => rmSync(out, { recursive: true, force: true }));

async function capture(
  profile: string,
  slug: string,
  memory: Partial<Record<Domain, Uint8Array>>,
  ...options: string[]
): Promise<number> {
  const dumps: string[] = [];
  for (const domain of ["wram", "sram"] as const) {
    const bytes = memory[domain];
    if (!bytes) continue;
    const path = join(out, `${slug}.${domain}`);
    await Bun.write(path, bytes);
    dumps.push("--from-dump", `${domain}=${path}`);
  }
  return runCapture([profile, slug, ...dumps, ...options], {
    outDir: out,
    print: (line) => lines.push(line),
    endpoints: {
      mgba: { host: "127.0.0.1", port: 1 },
      retroarch: { host: "127.0.0.1", port: 1 },
    },
    pin: "auto",
  });
}

const contains = (bytes: Uint8Array, needle: readonly number[]) =>
  bytes.some((_, at) => needle.every((b, i) => bytes[at + i] === b));

async function expectNoOwner(profile: string, slug: string) {
  const path = (suffix: string) => join(out, profile, `${slug}.${suffix}.json`);
  const fixture = await loadFixture(path("fixture"));
  expect(fixture.anonymized).toBe(true);
  for (const region of fixture.regions) {
    const bytes = fromBase64(region.bytes);
    expect(contains(bytes, NAME_BYTES)).toBe(false);
    expect(contains(bytes, ID_BYTES)).toBe(false);
  }
  const golden = await loadGolden(path("expected.draft"));
  const json = JSON.stringify(golden.resources);
  expect(json).not.toContain(`"${OWNER}"`);
  expect(json).not.toContain(String(OWNER_ID));
  // biome-ignore lint/suspicious/noExplicitAny: a golden's resources are untyped JSON.
  return golden.resources as any;
}

const own = { ...CHARMANDER, otName: OWNER };

/** A Red game whose owner's name and ID are in the party, both box kinds and an opponent's party. */
function ownedRed() {
  const memory = redMemory();
  writeTrainerBattle(memory);
  const party = gen1Party([own]);
  put(memory, "wPartyMons", party.mons);
  put(memory, "wPartyMonOT", party.otNames);
  put(memory, "wBoxCount", boxBytes([own]));
  put(memory, "sBox1", boxBytes([own]));
  put(memory, "sBox12", boxBytes([own]));
  return memory;
}

/** A Crystal game with the owner in the same places. */
function ownedCrystal(species = CYNDAQUIL.species) {
  const memory = crystalMemory();
  writeCrystalBattle(memory);
  const party = gen2Party([{ ...CYNDAQUIL, species }, CYNDAQUIL]);
  party.otNames.set(gen2Text(OWNER));
  putCrystal(memory, "wPartyCount", party.count);
  putCrystal(memory, "wPartySpecies", party.species);
  putCrystal(memory, "wPartyMons", party.mons);
  putCrystal(memory, "wPartyMonOTs", party.otNames);
  putCrystal(memory, "wPartyMonNicknames", party.nicknames);
  putCrystal(memory, "wPlayerName", gen2Text(OWNER));
  for (const name of ["sBox", "sBox14"] as const) {
    const box = gen2Box([CYNDAQUIL]);
    box.set(gen2Text(OWNER), 662);
    putCrystal(memory, name, box);
  }
  return memory;
}

/** Every resource decoded, so none of them can pass by being left out of the golden. */
function expectAllResources(resources: Record<string, unknown>) {
  expect(Object.keys(resources).sort()).toEqual([
    "bag",
    "battle",
    "boxes",
    "party",
    "player",
  ]);
}

describe("fixture capture --anonymize on Gen 1 and Gen 2", () => {
  test("a Gen 1 capture keeps no owner name or ID, and owned mons stay the player's", async () => {
    expect(await capture("red-us-1.0", "red", ownedRed(), "--anonymize")).toBe(
      0,
    );

    const resources = await expectNoOwner("red-us-1.0", "red");
    const [mon] = resources.party.pokemon;
    expect(resources.player.name).toBe("ANON");
    expect(mon.ot.name).toBe("ANON");
    expect(mon.ot.id).toBe(resources.player.trainerId);
    expect(mon.nickname).toBe("BLAZE");
    expect(resources.boxes.boxes[0].slots[0].ot).toEqual(mon.ot);
    expect(resources.boxes.boxes[1].slots[0].ot).toEqual(mon.ot);
    expect(resources.boxes.boxes[11].slots[0].ot).toEqual(mon.ot);
    expect(resources.battle.opponent.party).toHaveLength(2);
  });

  test("a Gen 2 capture of all resources keeps no owner name or ID", async () => {
    expect(
      await capture("crystal-us-1.1", "crystal", ownedCrystal(), "--anonymize"),
    ).toBe(0);

    const resources = await expectNoOwner("crystal-us-1.1", "crystal");
    expectAllResources(resources);
    const [mon] = resources.party.pokemon;
    expect(resources.player.name).toBe("ANON");
    expect(resources.player.trainerId).toBe(10000);
    expect(resources.battle.opponent.party).toHaveLength(2);
    expect(mon.ot.name).toBe("ANON");
    expect(mon.ot.id).toBe(resources.player.trainerId);
    expect(mon.nickname).toBe("BLAZE");
    expect(resources.boxes.boxes[1].slots[0].ot).toEqual(mon.ot);
    expect(resources.boxes.boxes[13].slots[0].ot).toEqual(mon.ot);
  });

  // Anything that depends on the owner's ID would let a known ID elsewhere in memory reveal it.
  test("the file is the same whatever the owner's ID is", async () => {
    const red = (ownerId: number) => {
      const memory = redMemory();
      put(memory, "wPlayerID", [ownerId >> 8, ownerId & 0xff]);
      const mon = { ...own, otId: ownerId };
      put(memory, "wPartyMons", gen1Party([mon]).mons);
      for (const name of ["wBoxCount", "sBox2", "sBox12"] as const)
        put(memory, name, boxBytes([mon]));
      // Outside a battle this memory holds the map's wild Pokemon, which anyone can look up.
      put(memory, "wEnemyMons", new Uint8Array(6 * 44).fill(20));
      return memory;
    };
    const regions = async (slug: string, ownerId: number) => {
      await capture("red-us-1.0", slug, red(ownerId), "--anonymize");
      const path = join(out, "red-us-1.0", `${slug}.fixture.json`);
      return (await loadFixture(path)).regions;
    };

    expect(await regions("a", OWNER_ID)).toEqual(await regions("b", 777));
  });

  test("another trainer's Pokemon stays another trainer's", async () => {
    const memory = ownedRed();
    put(memory, "wPartyMons", gen1Party([{ ...own, otId: 48926 }]).mons);
    await capture("red-us-1.0", "traded", memory, "--anonymize");

    const golden = await loadGolden(
      join(out, "red-us-1.0", "traded.expected.draft.json"),
    );
    // biome-ignore lint/suspicious/noExplicitAny: a golden's resources are untyped JSON.
    const resources = golden.resources as any;
    const [mon] = resources.party.pokemon;
    expect(mon.ot.id).not.toBe(48926);
    expect(mon.ot.id).not.toBe(resources.player.trainerId);
  });

  test.each([
    ["red-us-1.0", ownedRed],
    ["crystal-us-1.1", ownedCrystal],
  ])("an appended %s frame writes the same IDs", async (profile, memory) => {
    for (let frame = 0; frame < 2; frame++)
      expect(
        await capture(profile, "walk", memory(), "--anonymize", "--append"),
      ).toBe(0);

    const [first, second] = frameStates(
      await loadSequence(join(out, profile, "walk.sequence.json")),
    );
    expect(second).toEqual(first);
  });
});

test("a new Gen 2 lead Pokemon patches no ID in an appended frame", async () => {
  for (const species of [CYNDAQUIL.species, 158])
    await capture(
      "crystal-us-1.1",
      "walk",
      ownedCrystal(species),
      "--anonymize",
      "--append",
    );

  const path = join(out, "crystal-us-1.1", "walk.sequence.json");
  const sequence = await loadSequence(path);
  // The species byte in the list and the one in the struct.
  expect(sequence.frames[1]?.patches).toHaveLength(2);
});
