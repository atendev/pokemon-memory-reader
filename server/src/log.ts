import type { Clock } from "./clock";

export interface Log {
  debug(message: string, data?: object): void;
  info(message: string, data?: object): void;
  warn(message: string, data?: object): void;
  error(message: string, data?: object): void;
}

export const silentLog: Log = {
  debug() {},
  info() {},
  warn() {},
  error() {},
};

function describe(data: object | undefined): string {
  if (data === undefined) return "";
  const parts = Object.entries(data).map(([key, value]) =>
    value instanceof Error
      ? `${key}=${value.message}`
      : `${key}=${JSON.stringify(value)}`,
  );
  return parts.length === 0 ? "" : ` (${parts.join(", ")})`;
}

/**
 * Control characters shown as `\uXXXX`. An emulator picks some of the logged text, and a terminal
 * would act on an escape code or let a line break forge a log line.
 */
const visible = (line: string): string =>
  line.replace(
    /\p{Cc}/gu,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

/** Logs to stderr. Debug lines show only with `--debug` (spec §9.3). */
export function consoleLog(debug: boolean): Log {
  const write = (level: string, message: string, data?: object) =>
    console.error(visible(`[${level}] ${message}${describe(data)}`));
  return {
    debug: (message, data) => {
      if (debug) write("debug", message, data);
    },
    info: (message, data) => write("info", message, data),
    warn: (message, data) => write("warn", message, data),
    error: (message, data) => write("error", message, data),
  };
}

const REPEAT_INTERVAL_MS = 10_000;

/**
 * Drops a line that says the same as one from the last 10 s, so an emulator that keeps changing
 * the game can't fill the log. Debug lines all pass.
 */
export function withoutRepeats(log: Log, clock: Clock): Log {
  /** When each recent line was logged, oldest first. */
  const recent = new Map<string, number>();
  const isRepeat = (line: string): boolean => {
    const now = clock.monotonic();
    for (const [old, at] of recent) {
      if (now - at < REPEAT_INTERVAL_MS) break;
      recent.delete(old);
    }
    if (recent.has(line)) return true;
    recent.set(line, now);
    return false;
  };
  const limited =
    (level: "info" | "warn" | "error") =>
    (message: string, data?: object): void => {
      if (!isRepeat(`${level} ${message}${describe(data)}`))
        log[level](message, data);
    };
  return {
    debug: (message, data) => log.debug(message, data),
    info: limited("info"),
    warn: limited("warn"),
    error: limited("error"),
  };
}
