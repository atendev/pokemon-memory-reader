# Decision report: coverage guard for fixtures and goldens (ticket 115)

Branch `t3/fixture-golden-coverage-guard-1`. The map is not edited here. The master adds the Decisions line.

## What exists now

Three checks, each a small separate function so ticket 130 can add its own beside them:

- Draft golden fails: already built in ticket 093 (`checkCoverage`). Not rebuilt.
- ROM-dependent field on `verified` fails: `server/test/support/golden-checks.ts`.
- Size caps and unknown files: `server/test/support/fixture-limits.ts`, run from `coverage.test.ts`.

## Decisions

| # | Question | Options | Choice | Who |
|---|---|---|---|---|
| 1 | How does the guard know a field is ROM-dependent? | infer it from null values in the golden; declare a list | Declare `ROM_FIELDS` by path pattern (trainer `classId`, `className`, `name`, `prizeMoney`, `items` under `battle.player.partner`, `battle.opponent.trainers[*]`, `battle.lastBattle.trainers[*]`). A null can be a real value, so inference would reject honest nulls. | implementer |
| 2 | Fail only on null, or on any value? | null only; any value | Any value. A fixture holds no ROM, so a non-null at a ROM field can't be confirmed against a game either. The message says null, value or absent. | implementer |
| 3 | A `verified` path that resolves to nothing | ignore; fail | Fail. A typo would otherwise verify nothing and still pass. | implementer |
| 4 | An ancestor path (`battle`, `battle.opponent.trainers[0]`) or a descendant (`...items[0]`) | exact match only; cover both | Cover both. Gemini raised this as blocking in round 2: exact match let `battle` verify every ROM field under it. `romSource` compares steps (equal or under a field). `coveredRomFields` walks the resources under an ancestor and reports each ROM field present. An ancestor holding none passes. | council seat (gemini), fixed by implementer |
| 5 | Path grammar | loose; strict | Keys `[\w-]+`, indexes `[n]`. Claude and Gemini both found the first regex accepted spaces and punctuation. | council seats, fixed |
| 6 | Size caps | one cap; per kind | Fixture 256 KB and sequence 1 MB come from spec §12.1. The spec sets none for goldens, so goldens and drafts get 1 MB as a backstop. The message names the file, size, cap and a fix, and says no Git LFS. | implementer |
| 7 | Unknown files under `fixtures/` | allow; fail in strict mode | Strict mode fails savestates, dumps and other unknown files. Allowed: `.md` anywhere, `.ts` beside the profile folders (the guard's own code). Gemini found that every file at the root was exempt, so a root-level dump passed. | council seat (gemini), fixed |
| 8 | Where size checks run | inside `checkCoverage`; in a test | In a test (`coverage.test.ts`). Sizes need disk, and spec §12.8 makes the guard a default-suite test. The old size test moved out of `file.test.ts`. | implementer; claude's round 1 minor declined |
| 9 | Sequence fixtures | design here; leave to 130 | Left to ticket 130. `FILE_KINDS` lists `.sequence.json` with the spec cap, and each check is separate so 130 extends them. | master note |

## Audit

- Round 1 (before this attempt): claude APPROVE 8, gpt APPROVE 8, gemini no reply. Counted by the master.
- Round 2: claude APPROVE 8, gpt APPROVE 9, gemini DISAPPROVE 7 (one blocking: ancestor and descendant paths; two minors: grammar, root files). All three fixed in commit `527ed96`, with tests.
- Round 3: claude APPROVE 8, gemini APPROVE 8, gpt APPROVE 9. Gate open.

## Minors declined

- Claude, round 1: size and savestate checks run from a test, not `checkCoverage` (decision 8).
- Gemini, round 3: `expand` skips a literal numeric index in a `ROM_FIELDS` pattern. No pattern uses one, so declined until one does.
- Claude, round 3: a root dotfile would fail strict mode, and the new key grammar might reject real golden keys. Checked: the fixtures root has no dotfiles and every key in the three real goldens is identifier-shaped. Nothing to change.

## Surfaced

- Extend `ROM_FIELDS` for CFRU hack species and name tables once the CFRU decoders land. Blocked by those decoder tickets.
