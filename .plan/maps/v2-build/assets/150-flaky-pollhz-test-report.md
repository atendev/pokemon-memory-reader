# Decision report: Fix the flaky `pollHz` read-loop test

## Cause

The test steps a manual clock 200 times, and each step awaited 20 `setTimeout(r, 0)` calls. Each waits about 1 ms of real time, so the test took about 4.2 s against Bun's 5 s limit.

## Decisions

| Question | Options | Choice | Who |
|---|---|---|---|
| How to drain the loop | `setImmediate`; fewer steps; longer timeout | `setImmediate` (same event-loop draining, no 1 ms wait). The ticket rules out a longer timeout; fewer steps would keep the real-time wait. | agent (auto mode) |
| Change the other test files with the same `flush` | change now; leave and surface | leave and surface. The slowest of those tests takes 1.3 s idle. | agent (auto mode) |

## Proof

- Under 40 busy-loop processes on 20 cores: old test timed out 5 of 5 runs, new passed 5 of 5 in under 0.5 s.
- Whole file: 100 of 100 runs passed; 9.0 s before, 0.1 s after.
- With the loop's rate hard-coded to 20 Hz the test still fails.
- CI run 52772741867: success. Lint and type check pass.
- Local `bun test`: 1 failure, `server/test/bridge/core.test.ts`, because this machine has Lua 5.5.

## Audit

Council APPROVE, round 1: claude claude-opus-5-6 9. Skipped: gemini (5h quota 1%), gpt (Copilot credits 17).

Declined, minor: the same `setTimeout` flush remains in sibling test files. Outside this ticket; surfaced as a ticket.
