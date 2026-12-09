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

Branch `t3/sequence-fixtures-append-approve`. Last audit round: 0 (no council yet). Nothing has been type-checked or run: `node_modules` is missing, so run `bun install` first.

**Done (written, untested), under `server/src/fixture/` unless noted:**
- `golden-checks.ts` (moved from `test/support`, imports fixed): rule sets via `compileRules`, `PLAIN_/SEQUENCE_ROM_RULES`, `sequenceVerifiedProblems`, `sequenceRoot`, `ANONYMIZED_FIELDS` and `anonymizedProblems`.
- `file.ts`: exports `metaShape`, `regionSchema`, `checkRegionOverlaps`, `sha256`, base64 helpers.
- `sequence.ts`: schema, `parseSequence` (replays and checks sha256), `startSequence`, `appendFrame`, `diffPatches` (`PATCH_MERGE_GAP` 16), `layoutDifference`, `ReplayFrames`.
- `../adapter/memory.ts`: `SliceAdapter` takes fixture, sequence or `ReplayFrames`; `advance()`, `frame`, `frameCount`.
- `decode.ts`: `decodeSequence` (battle tracker state carries, `FRAME_MS` 1000). `golden.ts`: sequence golden parse, load and assert.
- `capture-cli.ts`: `--append` (refusals before any write, a slug-derived anonymize key so frames stay stable). `approve-cli.ts`, `scripts/fixture-approve.ts`, `package.json` script.
- `test/support/coverage-guard.ts` scans sequence files, `form` field. `test/fixtures/replay.test.ts` replays sequence goldens.

**Left, in order:**
1. `bun install`, `bun run typecheck`, `bun run lint` (biome format), fix errors.
2. Check `fixture-limits.ts` and its test cover `.sequence.json` and sequence goldens (suffixes already exist).
3. Tests: sequence round-trip, replay, sha256 mismatch, `advance()` past end, out-of-region read; `--append` against `--from-dump` (frame 0, patches, each refusal leaves files untouched); `fixture:approve` (plain, sequence, each refusal); guard on sequence goldens (draft, ROM null, over 1 MB); mutated-intro-frame helper in `test/support/` plus a test that disk is unchanged.
4. `AGENTS.md` at repo root (none exists) and `server/test/fixtures/README.md`: agents never run `fixture:approve`.
5. Council audit (`wft audit 1`), decision report at `assets/131-sequence-fixtures-append-and-approve-report.md`, `wf-time.py close`, resolution into the ticket (delete this section), push, PR to `wayfinder/v2-build-master`.

Read first: `assets/130-sequence-fixtures-and-draft-approval.md`, `sequence.ts`, `capture-cli.ts`.
