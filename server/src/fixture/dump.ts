import type { Domain, Platform } from "@pokemon-memory-reader/internal/memory";
import type { Adapter, AdapterState } from "../adapter/types";

/** Serves flat per-domain memory dumps for `--from-dump` (spec §12.4). A range past a dump's end, or in a domain with none, fails. */
export function dumpAdapter(
  platform: Platform,
  dumps: ReadonlyMap<Domain, Uint8Array>,
): Adapter {
  const state: AdapterState = {
    connection: "connected",
    bridge: null,
    problem: null,
    game: {
      platform,
      crc32: null,
      sha1: null,
      romName: null,
      domains: Object.fromEntries(
        [...dumps].map(([domain, bytes]) => [domain, bytes.length]),
      ),
    },
    gameEpoch: 1,
  };
  return {
    id: "dump",
    limits: { minIntervalMs: 0, mergeGap: 0 },
    state,
    subscribe: () => () => {},
    read: async (ranges) => ({
      kind: "data",
      slices: ranges.map(({ domain, offset, length }) => {
        const dump = dumps.get(domain);
        return dump && offset + length <= dump.length
          ? dump.subarray(offset, offset + length)
          : null;
      }),
    }),
  };
}
