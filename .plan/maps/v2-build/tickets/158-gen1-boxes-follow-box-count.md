---
type: task
blocked_by: [152]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:59:05Z
---

# Gen 1 boxes follow the box count

## What to build

The "Gen 1 and shared code" list in section 6 of [amendment 152](../assets/152-gen1-gen2-boxes.md): the Gen 1 box decoder, the API text, the viewer notes and the tests.

## Done when

- [x] Each test listed there passes on synthetic data.
- [ ] Tests pass in CI.

## Answer

Built amendment 152's "Gen 1 and shared code" list. The count byte now decides which slots hold a mon, a count above 20 makes only that box unreadable, a species with no Dex number is listed as corrupt, and saved boxes read as empty before the first box change. The API text is updated, and the viewer no longer shows the staleness note.

Excluded: Gen 2 (its own ticket) and edits to the v2-rebuild spec, which the amendment overrides.

Local tests, type check and lint pass. CI runs on pull request 102 and was still pending at hand-back. [Decision report](../assets/158-gen1-boxes-follow-box-count-report.md).
