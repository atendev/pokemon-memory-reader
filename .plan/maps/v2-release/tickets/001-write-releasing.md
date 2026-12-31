---
type: task
blocked_by: []
claimed_by: claude-runner
claimed_at: 2026-12-31T11:43:05Z
---

# Write `RELEASING.md`

## What to build

`RELEASING.md` at the repo root, with the whole release order, owner-only steps marked, and every item under "`RELEASING.md` contents". Include what the two changelogs and the release workflows require.

Implements: [Release order](../../npm-publish/tickets/004-release-order.md) (order and `RELEASING.md` contents).

## Tests

Documentation only. Check each command and file name in it against the repo.

## Done when

- [ ] Every item in the decision's contents list is in the file.
- [ ] Every step only the owner can do is marked **Owner**.

## Answer

`RELEASING.md` at the repo root holds the release order, the owner-only steps, the tag and changelog rules of both release workflows, a pre-tag check, the app and API checklists and the LGPL steps. Excluded: a RetroArch smoke check, since it has no bridge script. [Report](../assets/001-write-releasing-report.md).
