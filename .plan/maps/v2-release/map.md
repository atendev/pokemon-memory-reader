# V2 release

## Destination

`@pokemon-memory-reader/api` and the app are released as `2.0.0`, with the package gaps fixed, the code audited and the documentation site live.

## Notes

- **This map executes.** It carries the work itself and overrides "plan, don't do".
- **Decisions** are in the [npm publish](../npm-publish/map.md) map. A build ticket does not reopen one. If one looks wrong, stop and tell the user.
- **Branch.** The default branch for this map is `wayfinder/v2-build-master`: cut ticket branches from it and merge them back into it. Never merge or push `main` until [Release 2.0.0](./tickets/019-release-2-0-0.md), and only on the owner's say.
- **Order.** Release steps follow [Release order](../npm-publish/tickets/004-release-order.md). `RELEASING.md` holds them once written.
- **Owner steps.** A step marked **Owner** is the user's alone: tags that publish, npm and GitHub settings, approvals. Ask and wait. Never push a release tag.
- **Names and web addresses** may break until the npm beta publishes, each listed in the release notes. After that, only additions within `/api/v2`.
- **Priority order:** API usability, code and API readability, performance, package size.
- **Comments** explain why, public exports are described, and a file starts with a short header saying what it contains. No comments that repeat the code, and no magic values or clever shortcuts.
- Skills: `tdd` where code changes.

## Decisions so far

- [Write `RELEASING.md`](./tickets/001-write-releasing.md): `RELEASING.md` now holds the release order, owner steps and checklists. Follow it for every tag.
- [Record the baseline](./tickets/002-record-the-baseline.md): `bun scripts/baseline.ts` measures; [the numbers](./assets/002-baseline.md) are the bar to end no worse than, compared back to back with commit `0aac34d`.
- [Security review of web, network and emulator connections](./tickets/003-security-review.md): every finding is fixed or settled by the user. Any website may read `/api/v2`, and only the program's own machine may change settings, which now includes requests from its own network address.
- [Bug review of the rest of the code](./tickets/004-bug-review.md): every finding is fixed or declined by the user. Hack profiles in the data folder now load at startup, and a battle count survives a reconnect to the same game.

## Not yet specified

## Out of scope

- The web viewer and bridge scripts in the audit.
