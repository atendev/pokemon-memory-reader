---
type: task
blocked_by: [142]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:17:36Z
---

# Anonymize Gen 2 player, box and battle regions

## What to build

`--anonymize` covers the Gen 2 party only (see [the report](../assets/149-anonymize-gen1-gen2-captures-report.md)). Once [Gen 2: player, bag, boxes and battle](./142-gen2-player-bag-boxes-battle.md) is built, replace names and trainer IDs in those regions too, including the real player ID.

## Done when

- [x] A synthetic Gen 2 capture of all resources holds no owner name or ID in the fixture or golden.
- [x] Tests pass in CI.

## Answer

The Gen 2 player, box and battle rewrites already came with [Gen 2: player, bag, boxes and battle](./142-gen2-player-bag-boxes-battle.md), so no anonymizer code changed (decided in auto mode). The Gen 2 test now captures all resources and checks that the fixture and golden hold no owner name or ID, including the real player ID. Nicknames, box names and the rival's name are still left. Tested on synthetic memory, and CI run 52779165446 passed. [Report](../assets/155-anonymize-gen2-player-box-battle-report.md).
