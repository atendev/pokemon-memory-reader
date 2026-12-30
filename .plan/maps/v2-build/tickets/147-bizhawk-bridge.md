---
type: task
blocked_by: [146]
assets: [../assets/147-bizhawk-bridge-report.md]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:12:26Z
---

# BizHawk bridge

## What to build

`bizhawk.lua` over the shared protocol core (spec §4), its adapter in the selector from [the adapters route](./080-adapter-selector-and-adapters-route.md), and `bizhawk` in the smoke script's bridge list.

## Done when

- [x] The shim passes the bridge tests with a fake emulator.
- [x] The compiled app serves `/bridges/bizhawk.lua`.
- [x] The owner loads it in BizHawk and sees a party, on Linux, with LuaSocket installed ([ticket 151](./151-bizhawk-linux-support-statement.md)).

## Answer

Built. `bizhawk.lua` runs over the shared protocol core, the app generates, installs and serves it like `mgba.lua`, its adapter takes part in auto selection, and the smoke script checks it. The connection screen has BizHawk load steps.

The owner ran the smoke test on their Linux desktop with BizHawk 2.11.1, with LuaSocket installed, and the party showed up (reported as a pass by the wayfinder-master thread). BizHawk was started with `--lua=<data folder>/bridges/bizhawk.lua` by a wizard script, so loading through the Lua console menu was not tried. Windows was not run.

Decisions and checks are in the [report](../assets/147-bizhawk-bridge-report.md).
