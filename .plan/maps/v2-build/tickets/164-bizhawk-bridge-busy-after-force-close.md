---
type: task
blocked_by: [160]
assets: [../assets/164-bizhawk-bridge-busy-after-force-close-report.md]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T16:14:31Z
---

# BizHawk bridge stays busy after the app is force-closed

## What to build

On Windows, after the app is killed while connected, `bizhawk.lua` never sees the connection close, keeps the old client and refuses the new app with "The bridge is in use" until BizHawk restarts. Make the bridge drop a dead client so a restarted app connects. See [the measurements](../assets/160-bizhawk-bridge-windows-check-report.md). A live app must not be dropped, paused or not.

## Done when

- [x] A test covers a client that goes silent without closing, and a new client is then accepted.
- [x] The real BizHawk result on Windows is recorded (the `AltServer-Windows` VM has BizHawk and snapshot `before-bizhawk-check`; ask the owner before starting it).
- [ ] Tests pass in CI.

## Answer

The app sends an empty `READ` every 2 s, and a bridge drops a held client that has sent nothing for 10 s when another program connects. Windows never reports the killed app's connection as closed, so silence is what the bridge goes by. A restarted app shows "busy" for a few seconds and then connects. A live app was kept, with BizHawk running or paused. The protocol number stays 1, and spec §4.8 and §4.10 are updated. Decided in auto mode.

Tests pass locally (2100, 21 skipped, under Lua 5.4). CI runs when the master branch takes this in, so that box stays open until then. Details are in the [report](../assets/164-bizhawk-bridge-busy-after-force-close-report.md).
