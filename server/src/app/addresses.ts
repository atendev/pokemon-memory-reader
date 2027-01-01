/** The addresses this machine has, and the URLs the viewer answers on. */
import { networkInterfaces } from "node:os";
import { hostRejection } from "../../../bridges/src/host";

/** Every address of this machine, read per request because joining a network changes them. */
export function machineAddresses(): string[] {
  return Object.values(networkInterfaces()).flatMap((entries) =>
    (entries ?? []).map((entry) => entry.address),
  );
}

/** The IPv4 addresses other devices can reach this machine at (spec §9.7). */
export function networkAddresses(): string[] {
  return Object.values(networkInterfaces()).flatMap((entries) =>
    (entries ?? [])
      .filter((entry) => entry.family === "IPv4" && !entry.internal)
      .map((entry) => entry.address),
  );
}

/** `0.0.0.0` and `::` bind every address, and none can be opened by that name. */
export const isWildcard = (host: string) => hostRejection(host) === "wildcard";

/** A host the way a URL or a `Host` header writes it. */
export const bracketed = (host: string) =>
  host.includes(":") ? `[${host}]` : host;

export interface ViewerUrls {
  /** Opens on this machine. */
  readonly local: string;
  /** One per network address, when the program is bound to all of them. */
  readonly network: readonly string[];
}

/** Where a server bound to `host` can be opened. */
export function viewerUrls(host: string, port: number): ViewerUrls {
  const url = (name: string) => `http://${bracketed(name)}:${port}`;
  if (!isWildcard(host)) return { local: url(host), network: [] };
  return {
    local: url(host === "0.0.0.0" ? "127.0.0.1" : "::1"),
    network: networkAddresses().map(url),
  };
}
