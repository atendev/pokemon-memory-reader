---
type: task
blocked_by: [008]
claimed_by:
claimed_at:
---

# Remove unused code

## What to build

Remove unused code, files and dependencies from the server, `internal/` and the package.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 4).

## Tests

The full test suite and the consumer smoke still pass.

## Done when

- [ ] Each removal is confirmed unused by a search or a tool.
- [ ] CI is green.
