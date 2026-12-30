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

- [ ] No server test `flush` waits on a real timer.
- [ ] Tests pass in CI.
