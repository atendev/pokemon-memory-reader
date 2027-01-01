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

## Answer

Two fresh reviewers found 14 problems. 11 are fixed, and the user settled the other three: any website may keep reading `/api/v2`, which the README now says, and open streams and late RetroArch replies stay as they are. The most serious one made the program exit when it lost its route to RetroArch. Each problem and its result is in [Security review findings](../assets/003-security-findings.md). Excluded: a limit on open event streams, a pause after each lost RetroArch packet, and limiting which sites may read the API.
