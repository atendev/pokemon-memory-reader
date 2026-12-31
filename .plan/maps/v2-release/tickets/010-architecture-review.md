---
type: task
blocked_by: [009]
claimed_by:
claimed_at:
---

# Improve the code's structure

## What to build

Run `improve-codebase-architecture` over the whole codebase in scope, not a diff. Fix the findings the user picks.

**Owner:** picks which findings to fix.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 5, first skill).

## Tests

Behaviour unchanged: the existing tests pass, plus tests at any new boundary.

## Done when

- [ ] Every finding is fixed, or declined by the user with a reason.
