---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:38:31Z
---

# Fix the flaky `pollHz` read-loop test

## What to build

The test `pollHz > the configured rate sets the tick interval` times out in some local runs, also on a clean checkout. Find the cause and make it deterministic.

## Done when

- [x] The test passes repeatedly in a loop, with no longer timeout used as the fix.
- [x] Tests pass in CI.

## Answer

The test was slow, not wrong: its `flush` waited about 1 ms of real time on each of some 4,000 `setTimeout(r, 0)` calls, about 4.2 s against a 5 s limit. `flush` in `server/test/loop/read-loop.test.ts` now uses `setImmediate` (decided in auto mode). A longer timeout was ruled out. Other test files with the same `flush` were left alone (decided in auto mode). [Report](../assets/150-flaky-pollhz-test-report.md).
