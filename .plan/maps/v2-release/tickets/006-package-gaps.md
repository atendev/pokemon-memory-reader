---
type: task
blocked_by: [005]
claimed_by:
claimed_at:
---

# Fix the package gaps

## What to build

`getBox`, `getPlayer`, `getBag`, `getBattle`, `getBoxes`, `signal` and the `aborted` error kind in `/client`; `code` and `status` filled from the app's error body; `subscribe` options without `signal`; the OBS example pinned to `@2.0.0-beta.1`; the stale comments removed; the README updated. Release notes (item 8) belong to [Publish the npm beta](./017-publish-npm-beta.md).

Implements: [Package gaps](../../npm-publish/tickets/001-package-gaps.md) (items 1 to 7, 9 and 10).

## Tests

`tdd`. Cover each helper, `validate` on a box, abort before the answer and during the body, a time limit, a 404 box and a 503.

## Done when

- [ ] Items 1 to 7, 9 and 10 of the decision are in the code and README.
- [ ] Tests and the consumer smoke pass.
