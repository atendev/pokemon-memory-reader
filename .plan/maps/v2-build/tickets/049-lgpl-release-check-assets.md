---
type: task
blocked_by: [048]
---

# LGPL release check and source assets

## Question

Per [the 042 amendment](../assets/042-bun-lgpl-terms.md): `scripts/lgpl-sources.ts` reads the pins from `scripts/notices/bun-runtime.json`, fetches Bun, tinycc and WebKit from upstream at those pins, and builds the source archives. `release.yml` runs it, attaches the archives to every release and lists them in `SHA256SUMS`, with no manual step. Offline and online release checks confirm the assets and notices.

## Acceptance

- Running the script builds the three archives (WebKit split into numbered parts at 2 GiB or more), and a failed fetch fails the release.
- The offline check runs in tests with no network call, and the online check fails when a pinned commit doesn't resolve or a source asset is missing.

## Handoff

Branch `wayfinder/049-lgpl-release-check`, wip commit `fea4107`, cut from `wayfinder/v2-build-master` at `2d24541`. Ticket not claimed in frontmatter (README says agents never write it). Council round 1 done, none open past round 2.

**Done.** `scripts/lgpl-sources.ts` (pins from manifest, `git fetch --depth 1` per pin, archive, split at 2 GiB into `.000` parts, SHA256SUMS append, release body section) and `scripts/lgpl-check.ts` (offline repo check, `--release <dir> --body <file>`, `--online` pin lookups, `--online --tag <tag>` reads the release assets from GitHub). Tests in `scripts/lgpl-*.test.ts` (43 pass), lint and typecheck clean, live `--online` and a real tinycc build worked. `package.json` scripts `lgpl:check` and `lgpl:sources`, step in `ci.yml` check job, new `rehost-smoke` job in `ci.yml`, new `.github/workflows/lgpl-pins.yml`.

**Council round 1.** gpt 9 APPROVE. claude 6 DISAPPROVE, gemini 7 DISAPPROVE. Fixed: relative `outDir` names (use `basename`), online check now reads release assets (`--online --tag`), dropped trailing split part (checks SHA256SUMS parts and the body's part count). Rebutted: `release.yml` doesn't exist, the beta.1 ticket creates it (map "Not yet specified"), so the script and checks ship as CLI entry points. Claude seat's third problem is that one.

**Left, in order.**
1. Round 2: send claude and gemini the fix hunks (`git show fea4107` vs the round 1 diff) and their rows, plus gpt as a confirming check. Cap: 5 rounds, 1 used.
2. Local check that `rehost-smoke` works could not run (auto mode blocked running a downloaded Bun). CI must prove it.
3. Step 5 commit gate with decision report, then push the branch, watch CI, trigger nothing on main.
4. Record resolution: `## Answer` in the ticket, Decisions bullet in `map.md`, `wf-time.py close`, delete this section. Add to the beta.1 fog line: `release.yml` must run `bun scripts/lgpl-sources.ts <dir> --sums SHA256SUMS --body <body>` and, on the draft, `bun scripts/lgpl-check.ts --online --tag <tag> --release <dir> --body <body>`.

**Read first.** `scripts/lgpl-check.ts`, `scripts/lgpl-sources.ts`, `.plan/maps/v2-build/assets/042-bun-lgpl-terms.md` §4, §7.
