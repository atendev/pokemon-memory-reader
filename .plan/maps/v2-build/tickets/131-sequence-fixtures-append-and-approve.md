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

## Answer

Sequence fixtures work as [the 130 amendment](../assets/130-sequence-fixtures-and-draft-approval.md) describes. A sequence round-trips, replays frame by frame through `SliceAdapter.advance()`, and a `sha256` mismatch fails the load. `fixture:capture --append` writes frame 0 or adds patch frames (changed ranges within 16 bytes merge), refuses without writing in each listed case, and `fixture:approve` promotes plain and sequence drafts and refuses each listed case. The guard covers sequence goldens, and a test builds a mutated intro frame at replay time with nothing mutated reaching disk.

- Code is in `server/src/fixture/` (`sequence.ts`, `golden.ts`, `golden-checks.ts`, `decode.ts`, `capture-cli.ts`, `approve-cli.ts`, `anonymize.ts`). The golden checks moved there from `test/support` so the approve CLI shares them.
- `--anonymize` on a sequence draws a random key at frame 0 and reads it back on each append (`recoverGen3Key`), so unchanged IDs stay unpatched and the originals stay hidden. A slug-derived key was rejected by the audit because the filename would reveal it.
- `--append` refuses when an approved sequence golden exists (the master default, kept).
- The "agents never run `fixture:approve`" rule is in `CONTEXT.md` and `server/test/fixtures/README.md`. The repo has no `AGENTS.md`.
- Council: 3 rounds, APPROVE (claude 8, gemini 9, gpt 8). [Report](../assets/131-sequence-fixtures-append-and-approve-report.md).

Timing: wall 22m, active 21m, user 0s, wait 48s, blocked 0s | implement 10m, audit 9m (3 rounds), gate 55s | tools 133 (9 subagent) | limits 0, compactions 0, handoffs 2 | ctx peak 157k | cost $5.04 sonnet-5-5 + $0.03 haiku-5-5
