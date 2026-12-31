---
type: task
blocked_by: [003]
claimed_by:
claimed_at:
---

# Bug review of the rest of the code

## What to build

A fresh reviewer goes area by area through everything the security review did not: decoders, profiles, config and other files read, ROM identification, updates, `internal/` and `api/`. Include input from files. Fix the serious problems.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (scope and order step 2).

## Tests

A failing test first for each fixed problem that can be tested.

## Done when

- [ ] Every file in `server/src`, `internal/` and `api/` was covered by this or the security review.
- [ ] Every finding is fixed, or declined by the user with a reason.
