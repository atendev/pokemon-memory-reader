---
type: task
blocked_by: [148]
claimed_by: t3-168
claimed_at: 2026-12-31T09:57:22Z
---

# Capture Gen 1 and Gen 2 battle outcome fixtures

## What to build

Capture fixtures for how a Gen 1 and a Gen 2 battle ends, and check the outcome the app reports. [Ticket 148](./148-verify-new-formats-on-real-games.md) lifted the formats without them.

## Done when

- [ ] Gen 1 and Gen 2 have verified battle outcome fixtures.

## Progress

- 2026-12-31: decoders read `wBattleResult` ([decision](../assets/168-gen1-gen2-outcomes.md)). Waiting on the owner to run `.handoff/168-play.sh`, which records and approves the fixtures. It is not in git.
- After the run: run the tests and `biome format --write` on the new goldens, note the skipped states, then audit. `proves-battle-result-won-trainer` is an extra slug beside the matrix.
