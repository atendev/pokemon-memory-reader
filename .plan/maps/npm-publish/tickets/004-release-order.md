---
type: grilling
blocked_by: []
claimed_by: claude runner 53c9ae58
claimed_at: 2026-12-31T11:29:06Z
---

# What is the release order?

## Question

Move v2 to `main`, release the app beta on GitHub, then publish `2.0.0-beta.1` to npm. This map also owns the app's final release, the `RELEASING.md` run (with the LGPL lines from ticket 048 and the open-enum baseline step), the owner's MIT reading (v2-build ticket 046), and the npm owner steps (v2-build ticket 114).

## Done when

- [x] The ordered steps are listed, with which ones only the owner can do.

## Answer

Decided by the user on 2026-12-31.

1. **`main`** moves to v2 only at the final release. This keeps [amendment 024](../../v2-build/assets/024-prereleases-without-main.md) and replaces "move v2 to `main`" first, as the Question had it. Until then betas and release candidates are tagged on `wayfinder/v2-build-master`, after their version bump and changelog land there.
2. **App beta** goes out after the audit's baseline and bug and security review, and before the rest of the audit.
3. **Documentation site** first goes live with the npm beta.
4. **Final `2.0.0`** comes after a release candidate of the app and package has been out for 2 weeks with no serious bug. A serious bug means a fix, the next candidate and a new 2 weeks.

### Order

**Owner** marks what only the owner can do.

**App beta**

1. Write `RELEASING.md` (contents below).
2. Audit steps 1 and 2 of [the audit plan](./002-audit-plan.md): baseline, then bug and security review. Fix the serious problems.
3. Set the app version to `2.0.0-beta.1`, write its `CHANGELOG.md` section, check the pinned CI actions for newer releases or advisories.
4. **Owner:** confirm the MIT text shipped for Bun is enough (v2-build ticket 046, including whether to strip the extra newline in the vendored `LICENSE.md`).
5. **Owner:** push `v2.0.0-beta.1`. Run the draft checklist and publish the draft.

**npm beta**

6. Finish the audit (steps 3 to 7) and the [package gaps](./001-package-gaps.md). **Owner:** approves the public names and picks which strict-review findings to fix.
7. Build the documentation site. Draft the `api/CHANGELOG.md` beta.1 section and set `api/package.json` to `2.0.0-beta.1`, with the OBS example pinned to it. **Owner:** approves the notes.
8. Write the npm setup `wizard.sh` (spec §13.8). Check the pinned CI actions. **Owner:** run the wizard to claim the `pokemon-memory-reader` npm org, publish and deprecate the `0.0.0` placeholder and register `release-api.yml` as trusted publisher; set GitHub Pages to allow publishing from release tags.
9. **Owner:** push `api-v2.0.0-beta.1`. This publishes to npm at once, then the site goes live.

**Release candidate**

10. Read No-Intro's DAT-o-MATIC terms (open since [the reference data amendment](../../v2-build/assets/019-reference-data-amendment.md), part 8); a problem goes to the **owner** before any candidate. Confirm `DEFAULT_BASE_URL` is settled and port 7425 is not IANA-assigned. Set versions, changelogs and the OBS pin to `2.0.0-rc.1`, check the pinned actions.
11. **Owner:** push `v2.0.0-rc.1` and `api-v2.0.0-rc.1`, run the draft checklist and publish the app draft.
12. Wait 2 weeks. On a serious bug, fix it, release the next candidate and restart the wait.

**Final**

13. On `wayfinder/v2-build-master`: set both versions to `2.0.0`, write both changelog sections, set the OBS example to `@2`, run `bun api/scripts/open-enums.ts baseline` and commit the file, delete `PRERELEASE_BRANCH`, remove the prerelease-only actions item from `RELEASING.md`.
14. **Owner:** approve moving `main` (fast-forward, else a merge commit, never squash or rebase).
15. **Owner:** push `v2.0.0` and `api-v2.0.0` on the new head of `main`. Publish the app draft, tick "Set as the latest release", then check it is not marked prerelease.

### `RELEASING.md` contents

- The order above.
- Every app candidate and `2.0.0` (spec §13.7): review the tier 2 and no-fixture list, all smoke jobs green, changelog written, release body carries the SmartScreen, quarantine, antivirus, best-effort and Rosetta-only notes. **Owner:** hand-test Ctrl+C on Windows and run the bridge smoke check per emulator. Run `check-icon-map` if the pinned sprites SHA changed.
- The app beta follows the same checklist.
- API releases: confirm the trusted publisher is configured.
- LGPL lines from ticket 048: add no terms of our own, and the Bun upgrade steps.
- Stable `api-v` tags: the open-enum baseline step.
- Before each prerelease: the pinned actions check.
- Dist-tags: prereleases go to `next`, stable versions to `latest`. Any other change is an owner-run `npm dist-tag` with 2FA (spec §13.8).
- A failed checklist: delete only the draft, never move or delete a pushed tag, fix on the branch the tag was cut from and cut the next version.

**Why:** testers get no known serious holes without waiting for the cleanup; the site is written once, after names settle; a candidate gets a full test period after every fix.

**Excluded:** moving `main` before the final release, an app beta with no security review or only after the whole audit, the site going live at the app beta or at `2.0.0`, releasing `2.0.0` straight from a beta, keeping the original end date after a candidate fix.
