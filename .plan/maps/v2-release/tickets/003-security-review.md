---
type: task
blocked_by: [002]
claimed_by: claude (atendev)
claimed_at: 2026-12-31T14:01:20Z
---

# Security review of web, network and emulator connections

## What to build

A fresh reviewer with its own brief goes through the server's web requests, local-network access, the any-origin CORS setting and input from emulators. Fix the serious problems.

Implements: [Audit plan](../../npm-publish/tickets/002-audit-plan.md) (order step 2).

## Tests

A failing test first for each fixed problem that can be tested.

## Done when

- [ ] Every finding is fixed, or declined by the user with a reason.
- [ ] Findings are recorded in this map's `assets/`.

## Handoff

Branch `wayfinder/v2-release-003`, cut from `wayfinder/v2-build-master` (this map's default branch). Work so far is in the `wip:` commit on it. Jev model check is done; don't repeat it. Findings and results: [003-security-findings.md](../assets/003-security-findings.md).

**Done**, each with a test seen failing first: E1 to E6 and W1. Lint, types and the touched tests pass. Full suite at the start: 2178 pass, 1 known fail (Lua 5.3/5.4 test, machine has 5.5).

**Left, in order**

1. W7: `checkPeer` in `server/src/app/guards.ts` also accepts this machine's own addresses (`networkInterfaces()` from `node:os`, unwrap `::ffff:`), passed to `createApp` as an optional `ownAddresses` so tests can set it. The debug guard stays loopback only. Test: bind host and peer 192.168.1.5 may write and sees paths, peer 192.168.1.20 may not. Update the comments that say "loopback peer".
2. W2: `server/src/icons/service.ts`, one helper for `readPack` and `readCache`: `stat` first, need `isFile()` and at most `MAX_ICON_BYTES`, then read. Test with a sparse oversized file or a `/dev/zero` symlink, time bounded.
3. W6: `server/src/update/check.ts`: build the link from the repo's release page and the checked version, never from `html_url`; cap the answer's size (reuse `readCapped` from the icon service).
4. W4: `frame-ancestors 'none'` on the viewer page. In a compiled build `viewer.files` is a plain list, and a copy with an extra `content-security-policy` in the html file's `headers` is served by `Bun.serve` with that header (tried, works). From source `files` is absent, so nothing changes there. Test in `server/test/e2e`.
5. W3: a short README section on who can read the data: any website, and anyone on the network when bound to it. Spec §1 wants the network risk in the docs.
6. Update the findings table, then the runner's steps 3 to 8. Report path: `assets/003-security-review-report.md`.

**The user's answers (2026-12-31)**

- Any website may read `/api/v2`: keep, and say so in the README.
- Settings locked on the bound machine: accept this machine's own addresses. This widens spec §9.5, which says loopback only.
- Stream limit (W5): leave it. Late replies (E7): leave it.

**Agent's decisions:** a failed RetroArch send counts as no reply and the next probe opens a new socket; one warning per outage; bridge complaints log once a minute and games once a second; bad hashes make a game message invalid; a pick list gives up after three tries.

**Council:** not started, 0 rounds used. Skipped gate: `tdd`'s question about which interfaces to test, since the tests use existing ones.

**Surfaced for ticket 004:** with host `0.0.0.0` the program prints one URL, `http://0.0.0.0:7425`, but spec §9.7 wants one per network address.

**Read first:** `server/src/app/guards.ts`, `server/src/app/app.ts`, `server/test/api/internal-routes.test.ts`, `server/src/icons/service.ts`, `server/src/update/check.ts`.
