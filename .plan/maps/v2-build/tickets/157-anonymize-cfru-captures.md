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
