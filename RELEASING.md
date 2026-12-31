# Releasing

How the app and `@pokemon-memory-reader/api` are released, up to and including `2.0.0`. Read the whole file before you tag.

**Owner** marks what only the owner can do. Nobody else pushes a release tag, moves `main`, publishes or deletes a draft, or changes npm and GitHub settings.

## How a release starts

A pushed tag starts the release. A pushed tag is never moved or deleted.

| Tag              | Version must match    | Workflow          | What comes out                                        |
| ---------------- | --------------------- | ----------------- | ----------------------------------------------------- |
| `v<version>`     | `server/package.json` | `release.yml`     | a **draft** GitHub release, which the owner publishes |
| `api-v<version>` | `api/package.json`    | `release-api.yml` | an npm publish **at once**, and a GitHub release      |

- A version with a `-`, such as `2.0.0-beta.1`, is a prerelease. Its commit must be on `origin/main` or `origin/wayfinder/v2-build-master`, so push the branch before the tag.
- A stable version must be on `origin/main`, and fails while `PRERELEASE_BRANCH` is still set in `scripts/check-release-ref.ts`.
- The release notes are the `## <version>` section of `CHANGELOG.md` (app) or `api/CHANGELOG.md` (package). The workflow fails if the section is missing or has a "To do." or "Not released yet." line.
- Links to this repo in those notes must use `blob/<tag>/` or `tree/<tag>/`.
- The workflows add the user notes from `scripts/release-notes.md` or `api/release-notes.md`.
- If a run fails for a passing reason, use GitHub's "Re-run". Never retag.

## Release order

Before every tag in these steps, run [Check before you tag](#check-before-you-tag). Before every `api-v` tag, also go through [API releases](#api-releases).

Betas and release candidates are tagged on `wayfinder/v2-build-master`. `main` moves to v2 only at the final release. The decisions behind this order are in [Release order](.plan/maps/npm-publish/tickets/004-release-order.md) and the [audit plan](.plan/maps/npm-publish/tickets/002-audit-plan.md).

### App beta

1. Write this file.
2. Run audit steps 1 and 2: record the baseline, then the bug and security review. Fix the serious problems.
3. Set the version in `server/package.json` to `2.0.0-beta.1` and write its `CHANGELOG.md` section. Run the [checks before every prerelease](#before-every-prerelease).
4. **Owner:** confirm the MIT text shipped for Bun is enough. This includes whether to strip the extra newline at the end of the vendored `scripts/notices/texts/bun_1.4.2__LICENSE.md.txt`, which upstream's file lacks. A test pins that file's hash.
5. **Owner:** push `v2.0.0-beta.1`. Run the [app checklist](#app-checklist) and publish the draft.

### npm beta

6. Finish the audit (steps 3 to 7) and fix the [package gaps](.plan/maps/npm-publish/tickets/001-package-gaps.md). **Owner:** approve the public names and pick which strict-review findings to fix.
7. Build the documentation site. Draft the `api/CHANGELOG.md` section for `2.0.0-beta.1`, set `api/package.json` to that version, and pin the example in `api/README.md` to `@2.0.0-beta.1`. **Owner:** approve the notes.
8. Write the npm setup `wizard.sh`. Run the [checks before every prerelease](#before-every-prerelease). **Owner:** run the wizard, which
   - claims the `pokemon-memory-reader` npm org,
   - publishes the `0.0.0` placeholder by hand and deprecates it with "use @next until 2.0.0",
   - registers `release-api.yml` as the package's trusted publisher.

   **Owner:** set GitHub Pages to allow publishing from release tags.

   `latest` points at the deprecated `0.0.0` until `2.0.0`.
9. **Owner:** push `api-v2.0.0-beta.1`. This publishes to npm at once, then the documentation site goes live.

### Release candidate

10. Before any candidate:
    - Read No-Intro's DAT-o-MATIC terms ([reference data amendment](.plan/maps/v2-build/assets/019-reference-data-amendment.md), part 8). A problem goes to the **Owner** first.
    - Confirm `DEFAULT_BASE_URL` in `api/src/client.ts` is settled. It is frozen from `2.0.0-rc.1` through all of 2.x.
    - Confirm port 7425 is not IANA-assigned. If it is, pick the nearest unassigned port in 7400 to 7499.
    - Confirm the npm org is claimed.

    Then set both versions, both changelogs and the OBS example to `2.0.0-rc.1`, and run the [checks before every prerelease](#before-every-prerelease).
11. **Owner:** push `v2.0.0-rc.1` and `api-v2.0.0-rc.1`. Run the [app checklist](#app-checklist) and publish the draft.
12. Wait 2 weeks. On a serious bug, fix it and start the 2 weeks again with the next candidate of the app and package. **Owner:** push its tags and publish its draft, as in step 11.

### Final

13. On `wayfinder/v2-build-master`, in the release commit:
    - Set `server/package.json` and `api/package.json` to `2.0.0`.
    - Write both `2.0.0` changelog sections.
    - Set the OBS example in `api/README.md` to `@2`.
    - Run `bun api/scripts/open-enums.ts baseline` and commit `api/open-enums.baseline.json`. See [Stable `api-v` tags](#stable-api-v-tags).
    - Delete `PRERELEASE_BRANCH` from `scripts/check-release-ref.ts`, with the code and tests that use it.
    - Remove the pinned actions item under [Before every prerelease](#before-every-prerelease).
14. **Owner:** approve moving `main`. Fast-forward it, or use a merge commit if it has moved. Never squash or rebase, so every beta and candidate tag stays reachable.
15. **Owner:** push `v2.0.0` and `api-v2.0.0` on the new head of `main`. Run the [app checklist](#app-checklist), publish the draft and tick "Set as the latest release". Then check `v2.0.0` is marked Latest and not prerelease.

## Before every prerelease

- **Pinned actions.** Check each `uses:` line in `.github/workflows/` for a newer release or a security advisory. If one needs an update, change its commit SHA on `wayfinder/v2-build-master`. Dependabot can't do this until `.github/dependabot.yml` reaches `main`.

## Check before you tag

On the commit you will tag, after it is pushed:

```sh
git fetch origin
bun install --frozen-lockfile
bun run lint && bun run typecheck && bun run notices --check && bun run coverage --check && bun test
```

`bun test` needs Lua 5.3 or 5.4 for the bridge tests. With Lua 5.5, one version test fails.

Then check the tag and preview its notes. For the app:

```sh
mkdir -p out
bun scripts/check-release-ref.ts check --tag "v$(jq -r .version server/package.json)"
bun scripts/check-release-ref.ts body --tag "v$(jq -r .version server/package.json)" --repo atendev/pokemon-memory-reader --out out/body.md
```

For the package:

```sh
mkdir -p out
bun scripts/check-release-ref.ts check --kind api --tag "api-v$(jq -r .version api/package.json)"
bun scripts/check-release-ref.ts body --kind api --tag "api-v$(jq -r .version api/package.json)" --repo atendev/pokemon-memory-reader --notes api/release-notes.md --out out/api-body.md
```

## App checklist

For every app beta, every candidate and `2.0.0`. Do it on the draft release, before publishing.

- [ ] Every smoke job is green, including the baseline, arm and Rosetta jobs, and so is the "Check the draft's LGPL assets" step.
- [ ] The changelog section is written.
- [ ] The tier 2 gaps and no-fixture lists in the release body are reviewed.
- [ ] The release body has the SmartScreen, macOS quarantine, antivirus, best-effort and Rosetta-only notes.
- [ ] Nothing in the release body, README or About page [adds terms of our own](#lgpl).
- [ ] If `ICON_SPRITES_SHA` in `server/src/icons/source.ts` changed, `bun run check-icon-map` passes. A miss blocks the release.
- [ ] **Owner:** Ctrl+C shuts the program down cleanly on Windows.
- [ ] **Owner:** bridge smoke check in mGBA: start the program, load `mgba.lua` from the release, load a game, and confirm the viewer shows the party.
- [ ] **Owner:** the same check in BizHawk with `bizhawk.lua`.
- [ ] **Owner:** publish the draft.

**If the checklist fails,** the **Owner** deletes only the draft. Never move or delete the pushed tag. Fix on the branch the tag was cut from (`wayfinder/v2-build-master` before `2.0.0`, `main` after) and cut the next version. **Owner:** push its tag.

## API releases

- [ ] **Owner:** confirm the trusted publisher on npm is set to this repository and `release-api.yml`. Renaming that file breaks publishing.
- [ ] The changelog section is written, and `api/package.json` has the same version.

A package publish has no draft step. If something is wrong after it, cut the next version. **Owner:** push its tag.

### Dist-tags

A prerelease goes to `next` and a stable version to `latest`, so publishing `2.0.0` is the promotion. **Owner:** make any other dist-tag change by hand with `npm dist-tag`, with 2FA.

### Stable `api-v` tags

In the release commit, run `bun api/scripts/open-enums.ts baseline` and commit `api/open-enums.baseline.json`. Review the diff: a baseline rewritten to match a bad edit still passes the test. See [Open enums](docs/open-enums.md).

## LGPL

The program contains WebKit's JavaScriptCore and tinycc, which are under the LGPL.

### Add no terms of our own

The README, release bodies, the About page and any later text must never add terms that stop users from changing the program for their own use or reverse engineering it to debug their changes. No test can check this.

### Rerun the relinking steps

**Owner:** when the Bun, WebKit or tinycc pin or the compile command changes, run the steps in [the relinking doc](docs/lgpl-relinking.md) again end to end on linux-x64 and update "Last verified". Do not release until this passes.

### Bun upgrade

1. Change the Bun version in `package.json`, and the pins in `scripts/notices/bun-runtime.json`. `release.yml` builds the source archives from those pins.
2. Check whether upstream Bun now ships a full MIT text with a copyright line. If it does, use it and remove the added terms file and its test. If not, carry the terms file over under the new version's name.
3. Update the WebKit and tinycc links in `README.md`.
4. **Owner:** recheck the patch list in [the relinking doc](docs/lgpl-relinking.md), then [rerun its steps](#rerun-the-relinking-steps).
5. Run `bun run lgpl-sources check --online` and `bun run notices --check`.
6. Open a pull request, and confirm the release smoke jobs and "LGPL pins" pass on it.
