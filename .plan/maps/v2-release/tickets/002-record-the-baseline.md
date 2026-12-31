---
type: task
blocked_by: []
claimed_by: claude (atendev)
claimed_at: 2026-12-31T11:49:18Z
---

# Record the baseline

## What to build

Before any other code changes:

- A repeatable script with a fake emulator that times server receipt of game data to the update being sent. PC box read cycles are excluded (spec §8.9).
- Processor use, memory and startup time with the fake emulator.
- Unpacked size of the packed package and size of the built app.

Write the numbers, the machine and the commands to this map's `assets/`.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 1, speed and size checks, Also measured).

## Tests

A test that the timing script runs and reports a count and a 99th-percentile time. No pass threshold yet.

## Done when

- [ ] The script and numbers are committed.
- [ ] Running it again on the same machine gives comparable numbers.

## Answer

`bun scripts/baseline.ts` records the numbers, and they are in [Baseline](../assets/002-baseline.md). Latency p99 is about 1 ms against the 10 ms target. Latency is timed from outside the server, so later restructuring does not break the script. Startup time moves by about a quarter between sittings, so later code is compared by measuring old and new back to back. Excluded: timing inside the server, measuring from source, and pinning to fast cores.
