---
type: task
blocked_by: [130, 115]
claimed_by: wfm-v2-build-master-1796799442
claimed_at: 2026-12-09
---

# Sequence fixtures, `--append` and `fixture:approve`

## What to build

Surfaced by [Sequence fixtures and draft approval](./130-sequence-fixtures-and-draft-approval.md). Build the sequence-file schema and loader, `SliceAdapter` replay with `advance()`, the sequence golden and its draft, `fixture:capture --append`, and the `fixture:approve` command, as [the amendment](../assets/130-sequence-fixtures-and-draft-approval.md) describes. Extend the coverage guard from [Coverage guard for fixtures and goldens](./115-fixture-and-golden-coverage-guard.md) to sequence goldens (a draft fails, ROM-dependent nulls stay off `verified`, a sequence over 1 MB fails). Tests run on synthetic frames built with `--from-dump` and test helpers. Real sequence captures belong to [ticket 120](./120-capture-tier1-fixtures-and-lift-supported.md), and the agent docs must say agents never run `fixture:approve`.

## Acceptance criteria

- A sequence round-trips, replays frame by frame, and a `sha256` mismatch fails the load.
- `--append` creates frame 0, adds patch frames, and refuses without writing in each case the amendment lists.
- `fixture:approve` promotes plain and sequence drafts and refuses each case the amendment lists.
- The guard covers sequence goldens.
- A test builds a mutated intro frame at replay time and nothing mutated reaches disk.
