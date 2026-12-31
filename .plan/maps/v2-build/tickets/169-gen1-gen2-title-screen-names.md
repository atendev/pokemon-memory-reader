---
type: task
blocked_by: [148]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-31T03:20:20Z
---

# Fix garbled names at the Gen 1 and Gen 2 title screen

## What to build

At the title screen with no save, Gen 1 and Gen 2 names read as `U+FFFD` characters, while boxes read as empty. Found in the dry run of [ticket 148](./148-verify-new-formats-on-real-games.md).

## Done when

- [ ] At the title screen the app shows no garbled names.
- [ ] Tests pass in CI.
