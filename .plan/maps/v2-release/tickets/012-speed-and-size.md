---
type: task
blocked_by: [011]
claimed_by:
claimed_at:
---

# Fix speed, running cost and size

## What to build

Fix what the measurements show. Shrink `schemas.d.ts` if the types stay as exact. Add CI checks that fail when the unpacked package or the built app grows more than 10% over its new size. No work to shrink the Bun runtime.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 6, speed and size rows, Also measured).

## Tests

99 of 100 updates under 10 ms in the timing script. A test that each size check fails above its limit.

## Done when

- [ ] The speed target is met.
- [ ] Running cost is no worse than the baseline on the same machine.
- [ ] Both size checks run in CI.
