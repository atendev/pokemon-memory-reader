/** Injected into the read loop and adapters so tests drive time without sleeping. */
export interface Clock {
  /** Wall time, for timestamps shown to clients. It can jump. */
  now(): number;
  /** For intervals. A wall-clock correction doesn't move it. */
  monotonic(): number;
  /** Returns a cancel function. */
  setTimeout(callback: () => void, ms: number): () => void;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  monotonic: () => performance.now(),
  setTimeout(callback, ms) {
    const handle = setTimeout(callback, ms);
    return () => clearTimeout(handle);
  },
};
