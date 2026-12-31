/** Checks that the baseline's timing run against the real program reports its samples. */
import { expect, test } from "bun:test";
import { measureLatency } from "./baseline";

test("the timing run reports a count and a 99th-percentile time", async () => {
  const latency = await measureLatency(
    [process.execPath, "server/src/main.ts"],
    20,
  );
  expect(latency.count).toBe(20);
  expect(latency.p99).toBeGreaterThan(0);
  expect(latency.p99).toBeLessThanOrEqual(latency.max);
}, 30_000);
