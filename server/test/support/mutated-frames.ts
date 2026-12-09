import type { RecordedRegion } from "../../src/fixture/file";
import {
  type FrameState,
  type ReplayFrames,
  replayFrames,
  type SequenceFile,
} from "../../src/fixture/sequence";

/**
 * Spec §12.5's mutation helper for sequences. Copies the real frame `at` and runs `mutate` on the
 * copy's regions, then inserts the copy before that frame, so the replay meets it first. The
 * sequence file holds only real captures, so a frame no game state makes (the invalid intro frame)
 * exists only here, in memory. Nothing this returns can be written to disk as a `SequenceFile`.
 */
export function withMutatedFrame(
  sequence: SequenceFile,
  at: number,
  mutate: (regions: RecordedRegion[]) => void,
): ReplayFrames {
  const frames = replayFrames(sequence);
  const real = frames.states[at];
  if (real === undefined) throw new Error(`the sequence has no frame ${at}`);
  const copy: RecordedRegion[] = real.map((r) => ({
    ...r,
    bytes: new Uint8Array(r.bytes),
  }));
  mutate(copy);
  const states: FrameState[] = [...frames.states];
  states.splice(at, 0, copy);
  return { dataFormat: frames.dataFormat, states };
}
