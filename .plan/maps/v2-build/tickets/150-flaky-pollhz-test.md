---
type: task
blocked_by: []
claimed_by:
claimed_at:
---

# Fix the flaky `pollHz` read-loop test

## What to build

The test `pollHz > the configured rate sets the tick interval` times out in some local runs, also on a clean checkout. Find the cause and make it deterministic.

## Done when

- [ ] The test passes repeatedly in a loop, with no longer timeout used as the fix.
- [ ] Tests pass in CI.
