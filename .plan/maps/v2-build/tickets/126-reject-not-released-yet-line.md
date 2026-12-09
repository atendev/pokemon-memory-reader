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
