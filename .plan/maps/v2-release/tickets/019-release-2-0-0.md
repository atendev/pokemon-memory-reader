---
type: task
blocked_by: [018]
claimed_by:
claimed_at:
---

# Release 2.0.0

## What to build

On `wayfinder/v2-build-master`: set both versions to `2.0.0`, write both changelog sections, set the OBS example to `@2`, run `bun api/scripts/open-enums.ts baseline` and commit the file, delete `PRERELEASE_BRANCH`, and remove the prerelease-only actions item from `RELEASING.md`. Run the app checklist.

**Owner:** hand-tests Ctrl+C on Windows and runs the bridge smoke check per emulator, approves moving `main` (fast-forward, else a merge commit, never squash or rebase), pushes `v2.0.0` and `api-v2.0.0` on the new head of `main`, publishes the app draft, ticks "Set as the latest release" and checks it is not marked prerelease.

Implements: [Release order](../../npm-publish/tickets/004-release-order.md) (steps 13 to 15).

## Tests

CI green on `main`'s new head before the tags.

## Done when

- [ ] Both `2.0.0` releases are published.
- [ ] The site shows `2.0.0`.
