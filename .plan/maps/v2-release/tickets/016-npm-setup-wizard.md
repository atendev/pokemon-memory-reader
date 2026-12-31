---
type: task
blocked_by: [013]
claimed_by:
claimed_at:
---

# Write the npm setup wizard

## What to build

A `wizard.sh` for the steps only the owner can do: claim the `pokemon-memory-reader` npm org, publish and deprecate the `0.0.0` placeholder, register `release-api.yml` as trusted publisher, and set GitHub Pages to allow publishing from release tags. Never ask for or store an npm token. Replaces v2-build ticket 114.

Implements: [Release order](../../npm-publish/tickets/004-release-order.md) (step 8); spec §13.8.

## Tests

The script passes a syntax check, and each step has a check that proves it.

## Done when

- [ ] The wizard covers each step with the exact values to enter.
- [ ] It never prints or stores a secret.
