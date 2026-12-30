/**
 * The `test:local` check for a hack that reads its location names from ROM (amendment 154 part 7).
 * It runs the server's own loader, so the owner's ROM passes the same checks a running game does.
 */
import { silentLog } from "../../server/src/log";
import { runJob } from "../../server/src/loop/job";
import { loadProfiles } from "../../server/src/profile/registry";
import { referenceData } from "../../server/src/reference";
import { romTablesJob } from "../../server/src/romtables/load";
import type { ShippedProfile } from "./gate";

/** Map section IDs are one byte, and `0xFD` up are special values (amendment 154 part 3). */
const SECTIONS = 0xfd;

export interface ExpectedLocations {
  readonly count: number;
  readonly names: Readonly<Record<number, string>>;
}

export const ROM_LOCATIONS: Readonly<Record<string, ExpectedLocations>> = {
  "radical-red-4.1": {
    count: 109,
    names: {
      88: "Pallet Town",
      157: "Oak‘s Lab",
      188: "Oak‘s Lab",
      196: "Celadon Dept.",
    },
  },
};

export async function locationProblems(
  shipped: ShippedProfile,
  profiles: readonly ShippedProfile[],
  rom: Uint8Array,
  expected: ExpectedLocations,
): Promise<string[]> {
  const profile = loadProfiles({ builtin: profiles, user: [] }).registry.get(
    shipped.id,
  );
  if (!profile) return [`${shipped.id} doesn't load`];
  const reference = referenceData(profile.dataFormat, profile.language);
  if (!reference) return [`${shipped.id} has no reference data`];
  const tables = await runJob(
    romTablesJob(profile, reference, silentLog),
    async (ranges) => ({
      kind: "data",
      slices: ranges.map((r) => rom.slice(r.offset, r.offset + r.length)),
    }),
  );
  if (!tables) throw new Error("a read from a file can't time out");

  const source = tables.sources.names.locations;
  const problems =
    source === "rom" ? [] : [`names.locations is ${source}, expected rom`];
  const loaded = Array.from({ length: SECTIONS }, (_, id) =>
    tables.names.locations(id),
  ).filter((name) => name !== null).length;
  if (loaded !== expected.count)
    problems.push(
      `${loaded} location names loaded, expected ${expected.count}`,
    );
  for (const [id, name] of Object.entries(expected.names)) {
    const found = tables.names.locations(Number(id));
    if (found !== name)
      problems.push(`location ${id} is ${found}, expected ${name}`);
  }
  return problems;
}
