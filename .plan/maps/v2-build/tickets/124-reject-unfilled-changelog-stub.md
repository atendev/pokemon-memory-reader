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
