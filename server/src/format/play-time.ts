/** The games store 60 for a moment before rolling the second over, so a read can catch it. */
export const settledFrames = (frames: number): number =>
  frames === 60 ? 59 : frames;
