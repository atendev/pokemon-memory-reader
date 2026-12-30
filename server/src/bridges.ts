import { buildBridge } from "../../bridges/src/build";
import { hostRejection } from "../../bridges/src/host";
import { APP_VERSION } from "./version";

/** The bridges the program serves and installs, by the name in `/bridges/<name>.lua`. */
export const BRIDGE_NAMES = ["mgba", "bizhawk"] as const;
export type BridgeName = (typeof BRIDGE_NAMES)[number];
export const BRIDGE_LABELS: Readonly<Record<BridgeName, string>> = {
  mgba: "mGBA",
  bizhawk: "BizHawk",
};

/** Bridge source by name, or a function that reads the current sources. */
export type BridgeSources =
  | Readonly<Record<string, string>>
  | (() => Readonly<Record<string, string>>);

export interface BridgeEndpoint {
  readonly host: string;
  readonly port: number;
}

/** Generates each bridge with its endpoint filled in (spec §4.1, §4.11). One whose host a script can't carry is left out. */
export async function generateBridges(
  endpoints: Readonly<Record<BridgeName, BridgeEndpoint>>,
): Promise<Partial<Record<BridgeName, string>>> {
  const writable = BRIDGE_NAMES.filter(
    (name) => hostRejection(endpoints[name].host) === null,
  );
  const entries = await Promise.all(
    writable.map(
      async (name) =>
        [
          name,
          await buildBridge(name, { ...endpoints[name], build: APP_VERSION }),
        ] as const,
    ),
  );
  return Object.fromEntries(entries);
}
