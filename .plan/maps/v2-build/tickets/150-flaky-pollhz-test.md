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

- [ ] The test passes repeatedly in a loop, with no longer timeout used as the fix.
- [ ] Tests pass in CI.
