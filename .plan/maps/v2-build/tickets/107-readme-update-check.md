---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796782451
claimed_at: 2026-12-09T02:14:27Z
---

# README states that the update check exists

## What to build

Spec §9.8 says the README states that the update check exists. [Update check and the `/update` route](./076-update-check-and-update-route.md) built the check, which asks GitHub for the latest release at startup and every 24 hours and can be turned off with the `updateCheck` setting. Add that statement to the README, naming the setting and what the check sends and receives. The README may not exist yet or may be v1 text, so read it first. If the release README belongs to a later ticket, add the paragraph where that ticket will find it and say so in the report.

## Acceptance criteria

- The README says the check exists, that it is on by default, how to turn it off and that it never blocks startup.
- `bun run lint` passes.

## Answer

The README has an "Update check" section under "Running a downloaded build". It says the check is on by default, runs at startup and every 24 hours once the server is listening, and never blocks startup. It names what the request sends (the release-list URL, a `User-Agent` with the version, and the IP address GitHub sees) and what it reads back, and gives both ways to turn it off: the Settings toggle, or `"updateCheck": false` in `config.json` plus a restart.

No later ticket owns a release README, so the section went straight in. The per-OS config paths are left out because the program prints the path at startup. [Report](../assets/107-readme-update-check-report.md).

Timing: wall 4m, active 4m, user 0s, wait 23s, blocked 0s | implement 1m, audit 2m (2 rounds), record 41s | tools 45 (4 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 122k | cost $0.96 sonnet-5-5 + $0.01 haiku-5-5
