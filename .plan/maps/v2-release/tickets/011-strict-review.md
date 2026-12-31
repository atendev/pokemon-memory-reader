---
type: task
blocked_by: [010]
claimed_by:
claimed_at:
---

# Run the strict code review

## What to build

Run `thermo-nuclear-code-quality-review` once over the whole codebase in scope. Fix the findings the user picks and apply the map's comment rules. No fixed line limit per file. Do not repeat the review until it finds nothing.

**Owner:** picks which findings to fix.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 5, second skill, and the readability row).

## Tests

Behaviour unchanged: the existing tests pass.

## Done when

- [ ] Every finding is fixed, or declined by the user with a reason.
- [ ] The comment rules hold across `server/src`, `internal/` and `api/`.
