import { isIP } from "node:net";

/** The URL parser puts every IPv6 spelling into one form, so `::0`, `0:0::0` and `::ffff:0.0.0.0` meet the entries here. */
const WILDCARDS = new Set(["0.0.0.0", "[::]", "[::ffff:0:0]"]);

function isWildcard(host: string): boolean {
  if (WILDCARDS.has(host)) return true;
  if (isIP(host) !== 6) return false;
  try {
    return WILDCARDS.has(new URL(`http://[${host.split("%")[0]}]`).hostname);
  } catch {
    return false;
  }
}

/** Why a bridge can't carry `host`, or null when it can (spec §4.1). */
export function hostRejection(host: string): "host_name" | "wildcard" | null {
  if (isWildcard(host)) return "wildcard";
  return isIP(host) === 0 ? "host_name" : null;
}
