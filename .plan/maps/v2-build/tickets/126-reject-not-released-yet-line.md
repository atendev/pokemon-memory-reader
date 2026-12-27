---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796784101
---

# Release body check rejects a leftover "Not released yet." changelog line

## What to build

Surfaced by [Release body check rejects an unfilled "To do" changelog stub](./124-reject-unfilled-changelog-stub.md). Tagged releases now fail on a "To do." line. A leftover "Not released yet." line in a changelog section would still be published. Make the same check fail on it, for the app `CHANGELOG.md` and `api/CHANGELOG.md`. Dry runs keep passing.

## Acceptance criteria

- A tagged release fails with a clear message when its section still says "Not released yet.", for the app and the API.
- A dry run with the current changelogs still passes.
- Tests cover both.

## Answer

`buildBody` in `scripts/check-release-ref.ts` now also fails a real run when the tag's changelog section has a line that starts with "Not released yet" (optional list marker, any case, followed by a period or the end of the line). The stubs' second sentence on that line does not hide it. A section with this and a "To do." line gets one error naming both. Dry runs skip the check, no workflow file changed, and both changelog headers name the rule.

Excluded: matching the phrase mid-line, so notes such as "Boxes are not released yet." still pass.

Report: [126 report](../assets/126-reject-not-released-yet-line-report.md). Audit: APPROVE in round 1 (claude 9, gemini 8, gpt 10). CI not run here, the master runs it on the merged batch.

Timing: wall 2m, active 2m, user 0s, wait 26s, blocked 0s | implement 1m, audit 1m (1 round) | tools 28 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 118k | cost $0.81 sonnet-5-5 + $0.01 haiku-5-5
