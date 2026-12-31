---
type: task
blocked_by: [015, 016]
claimed_by:
claimed_at:
---

# Publish the npm beta

## What to build

Draft the `api/CHANGELOG.md` beta.1 section, listing every breaking change since the app beta. Set `api/package.json` to `2.0.0-beta.1` with the OBS example pinned to it. Check the pinned CI actions.

**Owner:** approves the notes, runs the wizard and pushes `api-v2.0.0-beta.1`.

Implements: [Release order](../../npm-publish/tickets/004-release-order.md) (steps 7 to 9); [Package gaps](../../npm-publish/tickets/001-package-gaps.md) (items 7 and 8).

## Tests

CI green on the tagged commit. After publishing, install the package from npm and run the consumer smoke.

## Done when

- [ ] The package is on npm under `next`.
- [ ] The documentation site is live.
