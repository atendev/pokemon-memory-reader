---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:49:32Z
---

# Gen 3 anonymize key can be recovered from a fixed in-game trade ID

## What to build

Gen 3 anonymization XORs trainer IDs with a key, and an in-game trade's ID is public, so the key and the owner's ID can be worked out (see [the report](../assets/149-anonymize-gen1-gen2-captures-report.md)). Gen 1 and 2 use fixed replacement IDs for this reason. Close the leak for Gen 3 and check the committed Gen 3 fixtures.

## Done when

- [ ] A test with a trade mon shows the owner's ID can't be derived from the fixture.
- [ ] Committed fixtures are checked and redone if they leak.
- [ ] Tests pass in CI.

## Answer

`--anonymize` no longer XORs Gen 3 IDs with a key. Trainer IDs become 10000 for the owner and 20000 for anyone else, and each secret ID is set so `tid ^ sid`, and so shininess, is unchanged (decided in auto mode). No committed fixture leaked, so none was redone. Excluded: keeping the key and special-casing public trade IDs, since any unlisted public ID would reveal it. See [the report](../assets/156-gen3-anonymize-key-from-trade-id-report.md).
