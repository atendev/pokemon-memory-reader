---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796782451
claimed_at: 2026-12-09T02:33:05Z
---

# Release body check rejects an unfilled "To do" changelog stub

## What to build

Surfaced by [`api/CHANGELOG.md` stub for the API package release](./119-api-changelog-stub.md). The release body checks only need a non-empty changelog section, so a tag cut before the "To do." lines are filled would publish placeholder notes. Make both checks (app `CHANGELOG.md` and `api/CHANGELOG.md`) fail on a section that still holds a "To do." line. Dry runs must keep passing with the stubs in place.

## Acceptance criteria

- A tagged release fails with a clear message when its changelog section still has a "To do." line, for the app and the API.
- A dry run with the current stubs still passes.
- Tests cover both checks.

## Answer

`buildBody` in `scripts/check-release-ref.ts`, which both release workflows run, now fails a real run when the tag's changelog section has a "To do." line. The message names the file and the version. A line counts when it is only "To do" (any case, with or without the period or a list marker), so prose such as "Nothing left to do." passes. Dry runs skip the check and keep the stubs in the body. No workflow file changed, and both changelog headers mention the new rule.

Excluded: filling in the stubs, and rejecting the stubs' "Not released yet." intro line, which would still publish if only the bullets were filled (surfaced as a follow-up).

Report: [124 report](../assets/124-reject-unfilled-changelog-stub-report.md). Audit: APPROVE in round 2 (claude 8, gemini 10, gpt 10). CI not run here, the master runs it on the merged batch.

Timing: wall 4m, active 3m, user 0s, wait 58s, blocked 0s | implement 1m, audit 2m (2 rounds) | tools 38 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 127k | cost $1.04 sonnet-5-5 + $0.01 haiku-5-5
