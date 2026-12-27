# Decision report: sequence fixtures, `--append` and `fixture:approve`

Ticket 131. Design is settled in [the 130 amendment](./130-sequence-fixtures-and-draft-approval.md). This lists what the build decided or changed, and the audit.

Audit: council of three (claude/haiku, gemini-4-neon, gpt-6.1-sol), 3 rounds, APPROVE. Final seats: claude 8, gemini 9, gpt 8.

## Build decisions

| # | Question | Options | Choice | Made by |
|---|---|---|---|---|
| 1 | How far apart may two changed byte ranges be and still merge into one patch? | 0 (never merge), 16, 64 | 16 bytes (`PATCH_MERGE_GAP`). Fewer, larger patches than 0, little unchanged data carried. | implementer |
| 2 | `--append` when an approved sequence golden exists | refuse (master default), allow and leave the golden stale | Refuse. A new frame changes the sequence the golden checked, so the owner removes it first. | master default, kept |
| 3 | Where do the golden checks live? | stay in `test/support`, move to `src/fixture/golden-checks.ts` | Moved, so the approve CLI and the guard share one list of ROM-dependent nulls and anonymized fields. | implementer |
| 4 | A plain fixture and a sequence with the same slug | forbid on disk, allow on disk but fail the guard on the pair | Allowed on disk; the coverage guard fails the pair. | implementer |
| 5 | Where does the "agents never run `fixture:approve`" rule live? | `AGENTS.md`/`CLAUDE.md`, `CONTEXT.md` plus the fixtures README | The repo has no `AGENTS.md` or `CLAUDE.md`, so it is in `CONTEXT.md` (Fixture entry) and `server/test/fixtures/README.md`. | implementer; council seats raised the dangling `AGENTS.md` comment in round 1, now fixed |
| 6 | Anonymize key for appended frames | random per frame, slug-derived, one random key per sequence | Frame 0 draws a random key; later frames read it back as `previousTrainerId ^ rawTrainerId` (`recoverGen3Key`), trainer ID first, then the lead party Pokémon's OT ID. Nothing stores the key. | council (gemini round 1, blocking), implementer |

Decision 6 reversed the first build. The first build derived the key from the slug so unchanged IDs stayed unpatched across frames. Gemini showed the key is then recomputable from the public filename, so the original trainer IDs could be recovered from a committed file. A random key per frame would patch every ID in every frame. The recovered key keeps both properties. The Emerald profile does not declare `player.identity` yet, so today the party-lead probe is the live path.

## Audit rounds

- Round 1: claude 8 (APPROVE), gpt 9 (APPROVE), gemini 7 (DISAPPROVE, 2 blocking, 1 minor).
  - Fixed: dangling `AGENTS.md` comment in `scripts/fixture-approve.ts` (claude and gemini).
  - Fixed: slug-derived anonymize key (gemini, blocking), see decision 6.
  - Fixed: `assertSequenceGolden` had no unit test (gemini). Added three.
- Round 2 (all three, because the key fix made the earlier approvals stale): claude 8, gpt 9, gemini 8, all APPROVE.
  - Fixed: the party probe did not skip empty slots (gemini).
  - Added a test that the same slug and memory gives different anonymized frame 0 files in two directories (claude's note that the first key test would pass for a constant key).
- Round 3: claude 8, gemini 9, gpt 8, all APPROVE.
  - Fixed: the `recoverGen3Key` doc comment now says the party probe is best effort (claude).

## Minor problems declined

- Claude r1: the "read outside the current frame's regions throws" test probes `ewram` offset 0. Declined: frame 0's region set bounds every frame, so the check is one code path.
- Claude r2: if the lead Pokémon changes between frames, the party probe returns a key that is not frame 0's. Declined as a best-effort limit. The frame is still anonymized and only the file gets more patches. The doc comment says so.
- Claude r2: when recovery returns `undefined`, a fresh random key is drawn without a message. Declined. Same reason, no privacy effect.
- GPT r3: a non-empty party Pokémon whose OT ID is 0 is skipped as a probe. Declined. The function falls through to a fresh random key, and a zero OT ID does not occur in real saves.

## Verification

`bun run typecheck` clean, `bunx biome ci .` clean, server tests 1116 pass. One failure, `test/bridge/core.test.ts` ("Lua core runs under Lua 5.3 or 5.4"), fails on this machine's Lua 5.5 and predates this ticket. No fixture was captured, approved or regenerated, and no committed golden was touched.
