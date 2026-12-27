---
type: task
blocked_by: [092]
claimed_by: wfm-v2-build-master-1796799442
claimed_at: 2026-12-09
---

# Coverage guard for fixtures and goldens

## What to build

Surfaced by [`SliceAdapter`, fixture files and golden files](./091-slice-adapter-and-fixtures.md). Add a guard that fails on a draft golden, keeps ROM-dependent nulls off `verified`, and caps the size of files under `fixtures/`. It builds on the golden format from 091 and the capture tool.

## Acceptance criteria

- A draft golden fails the guard.
- A ROM-dependent null on `verified` fails the guard.
- An oversized fixture fails with a readable message.

## Answer

The guard is three small checks in `server/test/support/`, each separate so [ticket 130](./130-sequence-fixtures-and-draft-approval.md) can extend them.

- A draft golden fails the guard. This already existed from ticket 093's `checkCoverage` and stays.
- A ROM-dependent field on `verified` fails (`golden-checks.ts`). `ROM_FIELDS` declares the fields by path (trainer `classId`, `className`, `name`, `prizeMoney`, `items` under `battle.player.partner`, `battle.opponent.trainers[*]` and `battle.lastBattle.trainers[*]`), because a null alone can be honest. It fails on null, on a value, and on a missing field, and it also fails a path above or below a ROM field (`battle`, `...trainers[0].items[0]`). A `verified` path that points at nothing fails, and keys must be identifiers.
- An oversized fixture fails with a readable message (`fixture-limits.ts`, run from `coverage.test.ts`): fixture 256 KB and sequence 1 MB from spec §12.1, and 1 MB for goldens and drafts as a backstop since the spec sets no cap. The message names the file, size, cap and a fix. Strict mode also fails savestates and dumps under `fixtures/` (only `.md`, and `.ts` at the root, are allowed).

Excluded: sequence fixture design (ticket 130), inferring ROM fields from nulls, and putting the size checks inside `checkCoverage` (sizes need disk, and spec §12.8 makes the guard a default-suite test). A later ticket extends `ROM_FIELDS` for CFRU species and name tables once those decoders land. [Report](../assets/115-fixture-and-golden-coverage-guard-report.md).

Timing: wall 15m, active 12m, user 0s, wait 1m, blocked 0s | implement 3m, audit 8m (3 rounds) | tools 85 (6 subagent) | limits 0, compactions 0, handoffs 1 | ctx peak 154k | cost $2.83 sonnet-5-5 + $0.02 haiku-5-5
