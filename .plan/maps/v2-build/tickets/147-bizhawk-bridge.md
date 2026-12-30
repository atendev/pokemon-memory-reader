---
type: task
blocked_by: [146]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:12:26Z
---

# BizHawk bridge

## What to build

`bizhawk.lua` over the shared protocol core (spec §4), its adapter in the selector from [the adapters route](./080-adapter-selector-and-adapters-route.md), and `bizhawk` in the smoke script's bridge list.

## Done when

- [ ] The shim passes the bridge tests with a fake emulator.
- [ ] The compiled app serves `/bridges/bizhawk.lua`.
- [ ] The owner loads it in BizHawk and sees a party.
