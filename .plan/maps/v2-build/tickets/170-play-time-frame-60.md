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

## Answer

A play time frame counter of 60 now reads as 59 in the Gen 1, Gen 2 and Gen 3 (and CFRU) decoders, so `player` stays. 59 keeps the API's 0-59 range. Values above 60 still fail. PR: https://github.com/atendev/pokemon-memory-reader/pull/105

Excluded: minutes or seconds reading 60. The timers count those up the same way, but no capture has shown it.

Checks: local tests, lint and typecheck pass, except the Lua version test, which fails only because this machine has Lua 5.5. CI had not finished when this was recorded; see the PR's checks. [Decision report](../assets/170-play-time-frame-60-report.md).
