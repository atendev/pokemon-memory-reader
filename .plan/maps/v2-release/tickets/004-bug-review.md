---
type: task
blocked_by: [003]
claimed_by: claude (atendev)
claimed_at: 2027-01-01T10:14:45Z
---

# Bug review of the rest of the code

## What to build

A fresh reviewer goes area by area through everything the security review did not: decoders, profiles, config and other files read, ROM identification, updates, `internal/` and `api/`. Include input from files. Fix the serious problems.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (scope and order step 2).

Found by [Security review of web, network and emulator connections](./003-security-review.md), to fix here: with host `0.0.0.0` the program prints one address, `http://0.0.0.0:7425`, but spec §9.7 wants one per network address. The `Host` check in `server/src/app/guards.ts` must then accept those addresses too, or the viewer opened from one of them can't save settings.

## Tests

A failing test first for each fixed problem that can be tested.

## Done when

- [ ] Every file in `server/src`, `internal/` and `api/` was covered by this or the security review.
- [ ] Every finding is fixed, or declined by the user with a reason.
