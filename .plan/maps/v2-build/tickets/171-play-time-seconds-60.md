---
type: task
blocked_by: [170]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-31T03:27:06Z
---

# Don't drop `player` when play time seconds or minutes read 60

## What to build

[Ticket 170](./170-play-time-frame-60.md) accepts a frame counter of 60. The timers count seconds and minutes up the same way, so they can read 60 for one moment too, though no capture has shown it.

## Done when

- [ ] Seconds or minutes of 60 no longer drop `player`, with a test.
- [ ] Tests pass in CI.
