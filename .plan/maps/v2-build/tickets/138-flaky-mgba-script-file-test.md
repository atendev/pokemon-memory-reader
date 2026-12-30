---
type: task
blocked_by: []
claimed_by: atendev
claimed_at: 2026-12-30T12:37:32Z
---

# Fix the flaky test for the rewritten mGBA script

## What to build

Surfaced by [Fail the coverage guard when a tier 1 state doesn't show what it names](./137-guard-checks-tier1-state-content.md). CI run 52737269181 failed once on `a live mGBA endpoint change regenerates the served and installed script and flags the loaded one` in `server/test/cli/main.test.ts`, and passed on rerun. The test waits for the served script to change, then reads the installed file at once, so the likely cause is that the file is written after the served text changes.

## Acceptance criteria

- The cause is confirmed, and the test or the write order is fixed so the test can't read a stale file.
