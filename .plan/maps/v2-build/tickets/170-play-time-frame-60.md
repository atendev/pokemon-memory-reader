---
type: task
blocked_by: [148]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-31T03:20:20Z
---

# Don't drop `player` when the play time frame counter reads 60

## What to build

One Radical Red capture read the play time frame counter as 60. The decoder refuses anything over 59, so `player` was missing for that read. See the [148 report](../assets/148-verify-new-formats-on-real-games-report.md).

## Done when

- [ ] A frame counter of 60 no longer drops `player`, with a test.
- [ ] Tests pass in CI.
