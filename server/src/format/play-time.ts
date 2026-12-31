/** The games store 60 for a moment before rolling a timer over, so a read can catch it. */
export const settledTime = (value: number): number =>
  value === 60 ? 59 : value;
