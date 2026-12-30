---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:27:01Z
---

# Can BizHawk on Linux talk to the app?

## What to build

Run BizHawk on Linux and find out whether a Lua script can open a socket (it ships `socket/core.dll` for Windows only, see [Lua runtimes](./003-emulator-lua-runtimes.md)) and whether it keeps running while paused. The owner prefers Linux. A Windows virtual machine is the fallback, and the owner is willing to set one up.

## Done when

- [ ] A small script either exchanges data with a test server or fails with the recorded error.
- [ ] Pause behaviour is recorded.
- [ ] The answer names Linux or Windows for the next ticket. Ask the owner before installing system packages.
