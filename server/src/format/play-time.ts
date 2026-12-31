import { fail, ok, type Result } from "./types";

interface ClockTime {
  readonly minutes: number;
  readonly seconds: number;
  readonly frames: number;
}

/** The games store 60 for a moment before rolling a timer over, so a read can catch it. */
const settled = (value: number): number => (value === 60 ? 59 : value);

/** The part of the play time below the hours, or a failure when a timer is out of range. */
export function playClock(raw: ClockTime): Result<ClockTime> {
  const minutes = settled(raw.minutes);
  const seconds = settled(raw.seconds);
  const frames = settled(raw.frames);
  if (minutes > 59 || seconds > 59 || frames > 59)
    return fail(`play time ${minutes}:${seconds}:${frames} is out of range`);
  return ok({ minutes, seconds, frames });
}
