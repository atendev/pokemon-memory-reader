---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796782451
claimed_at: 2026-12-09T02:33:05Z
---

# Tell the owner when the mGBA endpoint can't be written into a script

## What to build

Surfaced by [Regenerate the installed `mgba.lua` when the mGBA endpoint changes live](./117-regenerate-mgba-lua-on-endpoint-change.md). `buildBridge` rejects a host name or a wildcard host. When a live `adapters` change sets one, the old script stays served and the server only logs a warning, while the stale note still says "Load mgba.lua again", which would load the same script. Report the rejection to the owner through `/adapters` and the viewer, and stop the stale note from asking for a reload that changes nothing.

## Acceptance criteria

- A host the script can't carry shows a clear note on `/adapters` and in the viewer, naming the host and the reason.
- The stale note no longer says to load the script again in that case.
- Tests cover a host name, a wildcard host and a valid address.

## Answer

`/adapters` now reports `scriptRejected` (`host_name`, `wildcard` or null) for a scripted adapter, next to `endpoint.host`. The viewer names the host and the reason in place of the "Load mgba.lua again" note and hides the download steps. The program no longer exits at startup when `config.json` holds such a host: it starts, serves no `mgba.lua` and leaves any installed file alone.

Excluded: rejecting these hosts in the settings schema, which spec §4.1 asks for and which conflicts with this ticket's note. No emulator run. [Report](../assets/122-mgba-endpoint-unwritable-notice-report.md).

Timing: wall 5m, active 5m, user 0s, wait 11s, blocked 0s | setup 2m, audit 2m (2 rounds) | tools 62 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 139k | cost $1.33 sonnet-5-5 + $0.01 haiku-5-5
