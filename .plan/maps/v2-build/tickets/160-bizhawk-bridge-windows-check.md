---
type: task
blocked_by: [147]
assets: [../assets/160-bizhawk-bridge-windows-check-report.md]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:37:03Z
---

# Run the BizHawk bridge on Windows x64

## What to build

HITL. Run the bridge in BizHawk on Windows x64: the viewer shows a party, the app still gets answers while BizHawk is paused, and the BizHawk version is recorded. Ask the owner before downloading or installing a virtual machine.

## Done when

- [x] The three results are recorded.

## Answer

All three pass with BizHawk 2.11.1 in a Windows 11 x64 virtual machine: the viewer showed the party, and an app started while BizHawk was paused got the status and party. Both the Lua Console and `--lua=` load the script.

The run also found that the bridge stays "busy" after the app is force-closed, until BizHawk is restarted (reloading only the script was not tried). That needs its own ticket. Details are in the [report](../assets/160-bizhawk-bridge-windows-check-report.md).
