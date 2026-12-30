---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:59:05Z
---

# Use `setImmediate` in the other server tests' `flush`

## What to build

Other server tests wait on real timers in `flush`, the pattern that made the `pollHz` test flaky (see [that ticket](./150-flaky-pollhz-test.md)). Switch them to `setImmediate`.

## Done when

- [x] No server test `flush` waits on a real timer.
- [ ] Tests pass in CI.

## Answer

Every server test `flush` now uses `setImmediate`: 10 files changed, joining `read-loop.test.ts` from [the pollHz ticket](./150-flaky-pollhz-test.md). Polling helpers that wait a set interval on a socket or process are not `flush` and were left alone (decided in auto mode). The "Tests pass in CI" box stays unchecked: this child ran no CI, so the push run confirms it. [Report](../assets/161-setimmediate-in-server-test-flush-report.md).
