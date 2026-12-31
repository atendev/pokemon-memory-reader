---
type: task
blocked_by: [002]
claimed_by: claude (atendev)
claimed_at: 2026-12-31T14:01:20Z
---

# Security review of web, network and emulator connections

## What to build

A fresh reviewer with its own brief goes through the server's web requests, local-network access, the any-origin CORS setting and input from emulators. Fix the serious problems.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 2).

## Tests

A failing test first for each fixed problem that can be tested.

## Done when

- [ ] Every finding is fixed, or declined by the user with a reason.
- [ ] Findings are recorded in this map's `assets/`.
