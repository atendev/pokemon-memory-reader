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

## Handoff

Branch `t3/sequence-fixtures-append-approve-1`. Last audit round: 0 (no council yet). Tag `wfm-v2-build-131-1796799442`.

**Done and verified:** `bun run typecheck` clean, `bunx biome ci .` clean, `server` tests 1111 pass. The one failure is `test/bridge/core.test.ts` ("Lua core runs under Lua 5.3 or 5.4"), which fails on this machine's Lua 5.5 and is not from this ticket.

- Sequence code under `server/src/fixture/` (`sequence.ts`, `golden.ts`, `golden-checks.ts`, `decode.ts`, `capture-cli.ts` `--append`, `approve-cli.ts`) and `SliceAdapter.advance()`. One fix this round: `diffPatches` narrows `rom` out of the domain.
- Tests: `server/test/fixture/sequence.test.ts` (round trip, sha256 mismatch, patch merge gap, advance past end, out-of-region read, mutated intro frame with a disk snapshot, every `--append` refusal), `approve.test.ts` (plain and sequence, each refusal), `server/test/fixtures/sequence-coverage.test.ts` (draft, ROM null, bad path, 1 MB cap). Helpers: `test/support/dump-capture.ts`, `mutated-frames.ts`. The stale `--append` usage case in `capture.test.ts` is removed.
- Docs: no `AGENTS.md` or `CLAUDE.md` exists, so the "agents never run `fixture:approve`" line is in `CONTEXT.md` (Fixture entry) and the new `server/test/fixtures/README.md`.

**Left, in order:**
1. `printf 'wft %s\n' 'audit 1'`, then the `council-audit` skill on the ticket's Done when list, the map's Notes and Decisions, and the diff against `wayfinder/v2-build-master`. Up to five rounds.
2. Decision report at `.plan/maps/v2-build/assets/131-sequence-fixtures-append-and-approve-report.md` (no unslop). Decisions to record: 16-byte patch merge gap; `--append` refuses when an approved sequence golden exists (master default kept); the golden checks moved from `test/support` to `src/fixture/golden-checks.ts` so the approve CLI shares them; slug-derived anonymize key so frames stay stable; a plain fixture and a sequence of one slug may both exist on disk, but the guard fails the pair.
3. `wf-time.py close` (slug `v2-build`, ticket 131), resolution into this ticket (delete this section), push without force, open a PR to `wayfinder/v2-build-master` and link it, return DONE.

Read first: `assets/130-sequence-fixtures-and-draft-approval.md`, `server/src/fixture/sequence.ts`, `capture-cli.ts`.
