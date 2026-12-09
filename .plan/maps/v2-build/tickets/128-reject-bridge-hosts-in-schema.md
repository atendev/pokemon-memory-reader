---
type: task
blocked_by: [127]
claimed_by: wfm-v2-build-master-1796788057
claimed_at: 2026-12-09T03:47:54Z
---

# Reject bridge host names and wildcards in the settings schema

## What to build

Surfaced by [Does the settings schema reject mGBA and BizHawk host names and wildcards?](./127-settings-reject-unwritable-hosts.md). Build the decision in that ticket's `## Answer`: one check in `bridges/src/host.ts`, used by the settings schema for the mGBA and BizHawk hosts only, and the removal of ticket 122's `scriptRejected` field and viewer note. `checkSettings` and the startup guard stay.

## Acceptance criteria

- Saving a host name or wildcard for the mGBA or BizHawk host is refused with the reason for that rejection kind. The RetroArch host is unchanged.
- A `config.json` that already holds one falls back to `127.0.0.1` with a warning, saves stay allowed, and a test covers a file holding `0.0.0.0`.
- `scriptRejected`, its viewer note and their tests are gone.
