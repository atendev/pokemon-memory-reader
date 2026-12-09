# Decision report: Reject bridge host names and wildcards in the settings schema

The design came from [ticket 127](../tickets/127-settings-reject-unwritable-hosts.md). This was a task ticket, so there was no grilling.

## Decisions made while building (implementer)

| Question | Options | Choice |
| --- | --- | --- |
| Where do the two reason messages live? | `internal/src/config.ts`, or `bridges/src/host.ts` | `config.ts`. `host.ts` returns only the rejection kind, so `checkSettings` keeps its own message. |
| What does `host.ts` export? | `isWildcard` and `hostRejection`, or `hostRejection` only | `hostRejection` only. Nothing outside the file used `isWildcard`. |
| What replaces ticket 122's process test? | Delete it, or rewrite it | Rewritten: a file holding `0.0.0.0` starts, warns, serves a loopback script, refuses a save of the wildcard and accepts another save. |
| Stale comments in `server/src/main.ts` | Keep, or trim | Trimmed the claims that `/adapters` reports the host and that a host name can reach live regeneration. The startup guard stays. |

## Audit

Council round 1, full mode: APPROVE. claude 8, gemini 8, gpt 9.

Declined minor problems:

- claude: the diff alone does not show the formatter that builds the warning and save messages. Declined: the tests assert the full strings and pass.
- gemini: in `server/test/cli/main.test.ts`, `rm(dataDir)` sits outside `finally`, so a failed assertion leaves a temp folder. Declined: it only happens on a failing run.

## Checks

- `biome ci` clean, type check passes in every workspace.
- `bun test`: 1745 pass, 21 skip, 1 fail (the known local Lua 5.5 test).
- `bun run build:exe`, then `bun test server/test/e2e` against it: 14 pass.

## Known limit

A bad value stays in `config.json` and warns at every start. Settings shows `127.0.0.1` and sends only changed fields, so re-typing `127.0.0.1` saves nothing. The owner edits the file, or saves another address first. This follows ticket 127, which leaves the file untouched.

## Gates

Used the wayfinder-runner gates as changed by the master: no commit question, no CI run, `map.md` untouched.
