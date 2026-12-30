---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:59:05Z
---

# Anonymize CFRU fixture captures

## What to build

`fixture:capture --anonymize` doesn't handle CFRU (see [the report](../assets/145-radical-red-resources-report.md)). Make it replace names and trainer IDs in every Radical Red resource. Read [the Gen 3 leak](./156-gen3-anonymize-key-from-trade-id.md) first, since CFRU shares Gen 3's ID layout.

## Done when

- [ ] A synthetic CFRU capture holds no owner name or ID in the fixture or golden.
- [ ] Tests pass in CI.

## Answer

`fixture:capture --anonymize` now accepts CFRU (decided in auto mode). It replaces the player name, OT names and trainer IDs in the player, party, boxes and battle regions, with the same stand-in IDs as Gen 3 (10000 owner, 20000 others, `tid ^ sid` kept). The bag holds no name or ID. CFRU records are plain, so only the name and ID change. Every data format can now be anonymized, so the "only knows Gen 1, 2 and 3" refusal is gone. Nicknames and box names are left alone, as in Gen 3. CI was not run; locally only the Lua version test fails, on this machine's Lua 5.5. See [the report](../assets/157-anonymize-cfru-captures-report.md).
