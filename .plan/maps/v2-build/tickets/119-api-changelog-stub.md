---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796782451
claimed_at: 2026-12-09T02:14:27Z
---

# `api/CHANGELOG.md` stub for the API package release

## What to build

Surfaced by [README SmartScreen text and `CHANGELOG.md` for the release body](./110-changelog-and-smartscreen-text.md) and [npm publishing workflow for the API package](./090-npm-publishing-workflow.md). A real `api-v*` tag fails the publish workflow before publishing unless `api/CHANGELOG.md` has a section for that version. Add the file with a `2.0.0-beta.1` stub that the workflow's changelog check finds.

## Acceptance criteria

- `api/CHANGELOG.md` exists and the `release-api.yml` check finds the `2.0.0-beta.1` section.
- A test fails when the section for the package version is missing.

## Answer

`api/CHANGELOG.md` has a `2.0.0-beta.1` stub and a one-line `2.0.0-alpha.0` section, the version `api/package.json` holds now. The `release-api.yml` body step finds both. A test in `scripts/release-api-workflow.test.ts` runs that step without `--dry-run` for the package version and for beta.1, so a version bump with no section fails.

Excluded: the version bump to `2.0.0-beta.1`, which amendment 024 item 2 lands with the cut, and filling in the stub.

Report: [119 report](../assets/119-api-changelog-stub-report.md). Audit: APPROVE in round 1 (claude 8, gemini 9, gpt 9). CI not run here, the master runs it on the merged batch.

Timing: wall 4m, active 4m, user 0s, wait 30s, blocked 0s | implement 55s, audit 2m (1 round) | tools 34 (2 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 120k | cost $0.88 sonnet-5-5 + $0.00 haiku-5-5
