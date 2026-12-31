---
type: task
blocked_by: [014]
claimed_by:
claimed_at:
---

# Generate the references and publish the site

## What to build

The web address reference from `openapi.json` and the package reference from TypeDoc. A site workflow that publishes when the owner publishes an app release, after `release-api.yml` publishes to npm (which calls it), and by hand from any branch or tag. Until the app's `2.0.0`, pre-releases publish; after it, only full releases. Every pull request builds the site and fails on a broken link without publishing.

Implements: [Documentation site](../../npm-publish/tickets/003-documentation-site.md) (pages 7 and 8, publishing).

## Tests

Workflow tests like the existing release workflow tests. A deliberately broken link fails the build.

## Done when

- [ ] All 11 pages build.
- [ ] The publish rules match the decision.
