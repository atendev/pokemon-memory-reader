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

- [x] Seconds or minutes of 60 no longer drop `player`, with a test.
- [ ] Tests pass in CI.

## Answer

Play time seconds or minutes of 60 now read as 59 in the Gen 1, Gen 2 and Gen 3 (and CFRU) decoders, so `player` stays. This is the rule ticket 170 set for frames, and it keeps the API's 0-59 range. Values above 60 still fail.

Excluded: widening the API to 0-60, and carrying into the next unit.

Checks: local lint and typecheck pass, and tests pass except the Lua version test, which fails only because this machine has Lua 5.5. CI had not finished when this was recorded; see the PR's checks. [Decision report](../assets/171-play-time-seconds-60-report.md).
