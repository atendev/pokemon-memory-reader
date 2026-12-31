---
type: task
blocked_by: [017]
claimed_by:
claimed_at:
---

# Release the candidate

## What to build

Read No-Intro's DAT-o-MATIC terms; a problem goes to the **Owner** before any candidate. Confirm `DEFAULT_BASE_URL` is settled and port 7425 is not IANA-assigned. Set versions, changelogs and the OBS pin to `2.0.0-rc.1`, check the pinned actions and run the app checklist.

**Owner:** run the Windows and bridge checks, push `v2.0.0-rc.1` and `api-v2.0.0-rc.1`, run the draft checklist and publish the app draft.

Then wait 2 weeks. A serious bug means a fix, the next candidate and a new 2 weeks. While waiting, write the candidate's publish date in this ticket and leave it claimed.

Implements: [Release order](../../npm-publish/tickets/004-release-order.md) (steps 10 to 12).

## Tests

CI and every smoke job green on each candidate's tagged commit.

## Done when

- [ ] A candidate of the app and package has been out for 2 weeks with no serious bug.
