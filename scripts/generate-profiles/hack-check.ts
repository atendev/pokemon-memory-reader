/**
 * The `test:local` check for a built-in hack profile that reads species info from ROM (amendment
 * 023 decisions 2 and 7). The owner's ROM must confirm the 0x1C stride, the base game's
 * signature must fail on it, so a ROM with no hash never loads the base profile, and the hack's
 * own signature must pass, so it does load the hack.
 */
import {
  parseInfo,
  SPECIES_INFO_STRIDE,
  type TableFormat,
  VANILLA_ABILITY_COUNT,
} from "../../server/src/romtables/tables";
import type { ShippedProfile } from "./gate";

const ROM_BASE = 0x08000000;
/** Strides a drifted layout would read at. The table must fail its checks at both. */
const WRONG_STRIDES = [0x1a, 0x1e];

type RomAddress = string | { readonly ptr: string; readonly offset: string };
interface InfoTable {
  readonly base: RomAddress;
  readonly count: number;
}

/** The hack profiles the release gate asks for a row from: those that state an `info` table. */
export function speciesInfoTable(profile: ShippedProfile): InfoTable | null {
  const info = profile.speciesData?.info;
  return profile.kind === "hack" && typeof info === "object" ? info : null;
}

/** The official profile a hack extends, through any hacks between. */
export function baseProfile(
  profile: ShippedProfile,
  profiles: readonly ShippedProfile[],
): ShippedProfile | null {
  const parent = profiles.find((p) => p.id === profile.extends);
  if (!parent) return null;
  return parent.kind === "official" ? parent : baseProfile(parent, profiles);
}

function offsetOf(rom: Uint8Array, address: RomAddress): number | null {
  if (typeof address === "string")
    return Number.parseInt(address, 16) - ROM_BASE;
  const at = Number.parseInt(address.ptr, 16) - ROM_BASE;
  if (at < 0 || at + 4 > rom.length) return null;
  const value = new DataView(rom.buffer, rom.byteOffset).getUint32(at, true);
  return value - ROM_BASE + Number.parseInt(address.offset, 16);
}

/** A profile with no words of its own passes. */
function signaturePasses(profile: ShippedProfile, rom: Uint8Array): boolean {
  const signature = (profile.identify?.signature ?? []) as ReadonlyArray<{
    address: string;
    bytes: string;
  }>;
  return signature.every(({ address, bytes }) => {
    const at = Number.parseInt(address, 16) - ROM_BASE;
    return (
      Buffer.from(rom.subarray(at, at + bytes.length / 2)).toString("hex") ===
      bytes
    );
  });
}

/** Every reason the hack's ROM doesn't bear the profile out. Empty when the check passes. */
export function hackProblems(
  profile: ShippedProfile,
  base: ShippedProfile,
  rom: Uint8Array,
): string[] {
  const table = speciesInfoTable(profile);
  if (!table) return [`${profile.id} states no species info table`];
  const start = offsetOf(rom, table.base);
  if (
    start === null ||
    start < 0 ||
    start + table.count * SPECIES_INFO_STRIDE > rom.length
  )
    return ["the species info table doesn't lie inside the ROM"];

  const abilities = profile.nameTables?.abilities;
  const abilityCount =
    typeof abilities === "object" ? abilities.count : VANILLA_ABILITY_COUNT;
  const format: TableFormat = profile.dataFormat === "cfru" ? "cfru" : "gen3";
  const passes = (stride: number) =>
    parseInfo(
      rom.subarray(start, start + table.count * stride),
      format,
      abilityCount,
      stride,
    ) !== null;

  const problems: string[] = [];
  if (!passes(SPECIES_INFO_STRIDE))
    problems.push("the species info table fails its checks at stride 0x1c");
  for (const stride of WRONG_STRIDES)
    if (passes(stride))
      problems.push(
        `the species info table also passes its checks at stride 0x${stride.toString(16)}, so they can't confirm the stride`,
      );

  if (signaturePasses(base, rom))
    problems.push(
      `${base.id}'s signature passes on this ROM, so without a hash it would load as the base game`,
    );
  if (!signaturePasses(profile, rom))
    problems.push(
      `${profile.id}'s own signature fails on this ROM, so without a hash it would not load`,
    );
  return problems;
}
