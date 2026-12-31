---
type: task
blocked_by: [006, 007]
claimed_by:
claimed_at:
---

# Check the API is usable

## What to build

A fresh agent with only the packed package and README writes four overlays: party, badges, battle HP and one PC box. It does not read our source. Fix what stops or confuses it. List the public names, including web addresses, for approval.

**Owner:** approves the list of public names.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 3 and the usability row).

## Tests

The four overlays run against the app with saved game data.

## Done when

- [ ] All four overlays work.
- [ ] The user approved the public names.
