---
type: task
blocked_by: [148]
claimed_by: t3-168
claimed_at: 2026-12-31T09:57:22Z
assets: [../assets/168-gen1-gen2-battle-outcome-fixtures-report.md, ../assets/168-gen1-gen2-outcomes.md]
---

# Capture Gen 1 and Gen 2 battle outcome fixtures

## What to build

Capture fixtures for how a Gen 1 and a Gen 2 battle ends, and check the outcome the app reports. [Ticket 148](./148-verify-new-formats-on-real-games.md) lifted the formats without them.

## Done when

- [x] Gen 1 and Gen 2 have verified battle outcome fixtures.

## Answer

Red and Crystal 1.1 have owner-approved fixtures for won, won against a trainer, ran, caught and lost, and Red for the end marker. Both formats now read `wBattleResult` and report what the [decision](../assets/168-gen1-gen2-outcomes.md) says. A drawn battle has no fixture. [Report](../assets/168-gen1-gen2-battle-outcome-fixtures-report.md).
