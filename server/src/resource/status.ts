import type { StatusResource } from "@pokemon-memory-reader/api/schemas";
import type { AdapterState } from "../adapter/types";
import { GENERATION } from "../format/registry";
import type { Identification } from "../identify/identify";
import { type TableSources, tableSources } from "../romtables/load";

export interface StatusInputs {
  readonly adapterId: string;
  readonly adapter: AdapterState;
  /** Where the loaded profile's names and data come from, when it declares ROM tables. */
  readonly tables?: TableSources | null;
  /** null until identification has run for the current game. */
  readonly identification: Identification | null;
  /** True after 1 s of consecutive read timeouts, until the next good read (spec §8.6). */
  readonly stalled: boolean;
}

/** A bridge is usable once connected with no problem (spec §4.7). */
export function isUsable(adapter: AdapterState): boolean {
  return adapter.connection === "connected" && adapter.problem === null;
}

const hex = (value: number, digits: number) =>
  value.toString(16).padStart(digits, "0");

function romOf({ adapter, identification }: StatusInputs) {
  const game = adapter.game;
  if (game === null) return null;
  const header = identification?.header ?? null;
  return {
    platform: game.platform,
    title: header?.title ?? null,
    gameCode: header?.platform === "gba" ? header.gameCode : null,
    revision:
      header === null
        ? null
        : header.platform === "gba"
          ? header.revision
          : header.maskRomVersion,
    globalChecksum:
      header?.platform === "gb" ? hex(header.globalChecksum, 4) : null,
    crc32: game.crc32,
    sha1: game.sha1,
    contentName: game.contentName ?? null,
    expansion:
      identification?.kind === "unidentified"
        ? (identification.expansion ?? null)
        : null,
  };
}

function gameOf(
  identification: Identification | null,
  tables: TableSources | null,
) {
  if (identification?.kind !== "identified") return null;
  const { profile, match, signature } = identification;
  const sources = tables ?? tableSources(profile);
  return {
    profileId: profile.id,
    name: profile.name,
    generation: GENERATION[profile.dataFormat],
    language: profile.language,
    dataFormat: profile.dataFormat,
    match,
    signature,
    features: { boxes: profile.features.boxes },
    ...sources,
  } as const;
}

/**
 * The `status` resource (spec §7.4, amendment 020). `adapter` is null while the adapter is
 * neither usable nor reporting a problem.
 */
export function buildStatus(inputs: StatusInputs): StatusResource {
  const { adapter, identification } = inputs;
  const usable = isUsable(adapter);
  const state: StatusResource["state"] = !usable
    ? "disconnected"
    : adapter.game === null || identification === null
      ? "no_game"
      : identification.kind === "unidentified"
        ? "unidentified"
        : "game";
  return {
    state,
    adapter:
      usable || adapter.problem !== null
        ? {
            id: inputs.adapterId,
            stalled: inputs.stalled,
            bridge: adapter.bridge && { ...adapter.bridge },
            problem: adapter.problem,
          }
        : null,
    rom: usable ? romOf(inputs) : null,
    game:
      state === "game" ? gameOf(identification, inputs.tables ?? null) : null,
  };
}
