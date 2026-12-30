import { describe, expect, test } from "bun:test";
import type { Range, ReadOutcome } from "../../src/adapter/types";
import { silentLog } from "../../src/log";
import { runJob } from "../../src/loop/job";
import { builtinProfiles } from "../../src/profile/builtin";
import { loadProfiles } from "../../src/profile/registry";
import type { Profile } from "../../src/profile/schema";
import { referenceData } from "../../src/reference";
import { missingRomTables, romTablesJob } from "../../src/romtables/load";
import { parseInfo } from "../../src/romtables/tables";
import {
  ABILITIES,
  OFFSETS,
  ROM_BASE,
  SPECIES,
  syntheticProfile,
  syntheticRom,
} from "../support/synthetic-rom";

function load(json: unknown): Profile {
  const { registry, problems } = loadProfiles({
    builtin: builtinProfiles,
    user: [{ path: "synthetic.json", json }],
  });
  expect(problems).toEqual([]);
  return registry.get("synthetic-hack") as Profile;
}

const reference = () => {
  const data = referenceData("cfru", "en");
  if (!data) throw new Error("no CFRU reference data");
  return data;
};

const serve =
  (rom: Uint8Array) =>
  async (ranges: readonly Range[]): Promise<ReadOutcome> => ({
    kind: "data",
    slices: ranges.map((r) => rom.slice(r.offset, r.offset + r.length)),
  });

async function tablesFor(profile: Profile, rom: Uint8Array) {
  const tables = await runJob(
    romTablesJob(profile, reference(), silentLog),
    serve(rom),
  );
  if (!tables) throw new Error("the load timed out");
  return tables;
}

describe("loading a hack's ROM tables", () => {
  test("gives names and species data from the ROM", async () => {
    const tables = await tablesFor(
      load(syntheticProfile()),
      syntheticRom().rom,
    );
    expect(tables.names.species(1)).toBe("Bulbasaur");
    expect(tables.names.moves(2)).toBe("Karate Chop");
    expect(tables.names.items(1)).toBe("Master Ball");
    expect(tables.names.abilities(2)).toBe("Drizzle");
    expect(tables.names.locations(1)).toBe("Viridian City");
    expect(tables.names.species(SPECIES)).toBeNull();
    expect(tables.speciesData.info(1)).toMatchObject({
      genderRatio: 31,
      growthRate: 3,
      abilities: [1, 2],
      hiddenAbility: 3,
      types: [12, 3],
    });
    expect(tables.speciesData.dex(1)).toBe(1);
    expect(tables.speciesData.dex(0)).toBeNull();
    expect(tables.speciesData.level(0, 1000)).toBe(10);
    expect(tables.speciesData.level(0, 101 ** 3)).toBeNull();
    expect(tables.moveData.move(1)).toEqual({ typeId: 0, basePp: 35 });
    expect(tables.sources).toEqual({
      names: {
        species: "rom",
        moves: "rom",
        items: "rom",
        abilities: "rom",
        locations: "rom",
      },
      speciesData: { info: "rom", dex: "rom", exp: "rom" },
      moveData: "rom",
    });
  });

  test("starts a location table at its firstId", async () => {
    const { locations } = syntheticProfile().nameTables;
    const tables = await tablesFor(
      load(
        syntheticProfile({
          nameTables: { locations: { ...locations, firstId: 88 } },
        }),
      ),
      syntheticRom().rom,
    );
    expect(tables.names.locations(88)).toBe("Pallet Town");
    expect(tables.names.locations(90)).toBe("Pewter City");
    expect(tables.names.locations(87)).toBeNull();
    expect(tables.names.locations(91)).toBeNull();
    expect(tables.names.locations(0)).toBeNull();
  });

  test("starts a location table without a firstId at 0", async () => {
    const tables = await tablesFor(
      load(syntheticProfile()),
      syntheticRom().rom,
    );
    expect(tables.names.locations(0)).toBe("Pallet Town");
    expect(tables.names.locations(2)).toBe("Pewter City");
    expect(tables.names.locations(3)).toBeNull();
  });

  test("uses reference data for a vanilla category", async () => {
    const tables = await tablesFor(
      load(
        syntheticProfile({
          nameTables: { species: "vanilla" },
          speciesData: { exp: "vanilla" },
        }),
      ),
      syntheticRom().rom,
    );
    expect(tables.names.species(1)).toBe("BULBASAUR");
    expect(tables.sources.names.species).toBe("builtin");
    expect(tables.sources.speciesData.exp).toBe("builtin");
    expect(tables.speciesData.level(0, 1000)).toBe(10);
  });

  test("follows a header pointer to a table", async () => {
    const synthetic = syntheticRom();
    synthetic.u32(0x144, ROM_BASE + OFFSETS.species);
    const species = syntheticProfile().nameTables.species;
    const tables = await tablesFor(
      load(
        syntheticProfile({
          nameTables: {
            species: {
              ...species,
              base: { ptr: "0x08000144", offset: "0x0" },
            },
          },
        }),
      ),
      synthetic.rom,
    );
    expect(tables.names.species(2)).toBe("Ivysaur");
  });

  test("discards a bad table whole, without falling back", async () => {
    const synthetic = syntheticRom();
    synthetic.rom.fill(1, OFFSETS.species + 11 * 3, OFFSETS.species + 11 * 4);
    const tables = await tablesFor(load(syntheticProfile()), synthetic.rom);
    expect(tables.names.species(1)).toBeNull();
    expect(tables.sources.names.species).toBe("unavailable");
    expect(tables.names.moves(1)).toBe("Pound");
  });

  test("discards a table whose base is outside cartridge space", async () => {
    const tables = await tablesFor(
      load(
        syntheticProfile({
          speciesData: {
            dex: { base: "0x02000000", count: 4 },
          },
        }),
      ),
      syntheticRom().rom,
    );
    expect(tables.speciesData.dex(1)).toBeNull();
    expect(tables.sources.speciesData.dex).toBe("unavailable");
  });

  test("is done with nothing when a read times out, so the loop tries again", async () => {
    const job = romTablesJob(load(syntheticProfile()), reference(), silentLog);
    expect(await runJob(job, async () => ({ kind: "timeout" }))).toBeNull();
  });

  test("treats every declared table as missing without a ROM", () => {
    const tables = missingRomTables(load(syntheticProfile()), reference());
    expect(tables.names.species(1)).toBeNull();
    expect(tables.speciesData.info(1)).toBeNull();
    expect(tables.speciesData.level(0, 1000)).toBeNull();
    expect(tables.moveData.move(1)).toBeNull();
    expect(tables.sources.names.species).toBe("unavailable");
    expect(tables.sources.moveData).toBe("unavailable");
  });
});

test("the species table fails validation at a wrong stride (amendment 023 §4)", () => {
  const { rom } = syntheticRom();
  const at = (stride: number) =>
    rom.slice(OFFSETS.info, OFFSETS.info + SPECIES * stride);
  expect(parseInfo(at(0x1c), "cfru", ABILITIES)).not.toBeNull();
  for (const stride of [0x1a, 0x1e])
    expect(parseInfo(at(stride), "cfru", ABILITIES, stride)).toBeNull();
});
