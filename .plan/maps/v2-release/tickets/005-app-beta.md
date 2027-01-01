---
type: task
blocked_by: [001, 004]
claimed_by: claude (atendev)
claimed_at: 2027-01-01T11:18:05Z
---

# Release the app beta

## What to build

Set the app version to `2.0.0-beta.1`, write its `CHANGELOG.md` section and check the pinned CI actions for newer releases or advisories. Run the app checklist in `RELEASING.md`.

**Owner:** confirm the MIT text shipped for Bun is enough (v2-build ticket 046, including whether to strip the extra newline in the vendored `LICENSE.md`), run the Windows Ctrl+C and per-emulator bridge checks, push `v2.0.0-beta.1`, run the draft checklist and publish the draft.

Implements: [Release order](../../npm-publish/tickets/004-release-order.md) (steps 3 to 5).

## Tests

CI and every smoke job green on the tagged commit.

## Done when

- [ ] The GitHub prerelease `v2.0.0-beta.1` is published.
