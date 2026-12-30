---
type: task
blocked_by: [160]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T16:14:31Z
---

# BizHawk bridge stays busy after the app is force-closed

## What to build

On Windows, after the app is killed while connected, `bizhawk.lua` never sees the connection close, keeps the old client and refuses the new app with "The bridge is in use" until BizHawk restarts. Make the bridge drop a dead client so a restarted app connects. See [the measurements](../assets/160-bizhawk-bridge-windows-check-report.md). A live app must not be dropped, paused or not.

## Done when

- [ ] A test covers a client that goes silent without closing, and a new client is then accepted.
- [ ] The real BizHawk result on Windows is recorded (the `AltServer-Windows` VM has BizHawk and snapshot `before-bizhawk-check`; ask the owner before starting it).
- [ ] Tests pass in CI.
