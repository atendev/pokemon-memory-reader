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

## Handoff

Branch `t3/fixture-golden-coverage-guard`, wip commits on top of `dbcef45`. Tag `wfm-v2-build-115-1796799442`. Context hit 151k at audit round 1.

**Done (all tests, typecheck, biome green; only the old Lua 5.5 `core.test.ts` failure remains):**
- `server/test/support/golden-checks.ts`: `resolvePath` (strict path grammar), `ROM_FIELDS` (trainer fields `classId/className/name/prizeMoney/items` under `battle.player.partner`, `battle.opponent.trainers[*]`, `battle.lastBattle.trainers[*]`), `romDependentProblems`, `unresolvedProblems`, `verifiedProblems`.
- `server/test/support/fixture-limits.ts`: `FILE_KINDS` caps (fixture 256 KB, sequence 1 MB, golden and draft 1 MB backstop since spec sets none), `sizeProblem`, `limitProblems` (strict mode fails unknown files such as savestates or dumps in profile folders).
- `coverage-guard.ts`: `FoundState.verifiedProblems`, filled by `scanFixtures`, reported by `checkCoverage` as failures. The draft-golden failure already existed from 093.
- Old size test in `file.test.ts` moved to a repo test in `coverage.test.ts`. New tests: `golden-checks.test.ts`, `fixture-limits.test.ts`.

**Left, in order:**
1. Audit round 2 (round 1 counted). Round 1: claude APPROVE 8, gpt APPROVE 8, gemini unreplied (task cancelled). Open minors: claude: size/savestate checks run from a test, not `checkCoverage` (decline: spec §12.8 says the guard is a default-suite test; sizes need disk). gpt: malformed paths could pass in `resolvePath` (fixed after round 1, hunk in `golden-checks.ts` plus test). Re-run all three seats on the diff `git diff dbcef45 HEAD -- server`.
2. Write the decision report to `.plan/maps/v2-build/assets/115-fixture-and-golden-coverage-guard-report.md`. Decisions: ROM list declared by path pattern, not inferred; flag even non-null values; unresolved verified path fails; golden/draft 1 MB backstop; strict unknown-file rule; no sequence design (ticket 130); the draft-golden check pre-existed in 093.
3. Surface ticket: extend `ROM_FIELDS` for CFRU hack species and name tables once CFRU decoders land (blocked by the CFRU decoder tickets).
4. Timing close, resolution in ticket (Answer section, delete this Handoff), commit, push without force, return DONE. Leave map.md alone.

**Read first:** the two new support files and `coverage-guard.ts`.
