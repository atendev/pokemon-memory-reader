---
type: task
blocked_by: [012]
claimed_by:
claimed_at:
---

# Run the audit's final check

## What to build

Rerun every check: the four overlays, the strict-review finding list, the timing script, running cost and both sizes. Then one `council-audit` over the audit's changes and results.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 7 and Done).

## Tests

All of the above, recorded in this map's `assets/`.

## Done when

- [ ] Every check passes.
- [ ] Every finding of the audit is fixed, or declined by the user with a reason.
- [ ] The council approves.
