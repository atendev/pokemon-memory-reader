---
type: task
blocked_by: [147, 151]
assets: [../assets/159-bizhawk-linux-wording-report.md]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:37:03Z
---

# Say what BizHawk on Linux needs

## What to build

Parts 3 to 5 of [amendment 151](../assets/151-bizhawk-linux-support-statement.md): the viewer, README and console message name the packages. Also run Debian's or Ubuntu's `lua-socket` with BizHawk. It starts only after the owner's smoke test in [BizHawk bridge](./147-bizhawk-bridge.md) passes on Linux.

## Done when

- [x] The viewer, README and console message name the packages.
- [x] The Debian or Ubuntu result is recorded.
- [x] Tests pass in CI.

## Answer

Done. The connection screen's BizHawk steps now start with the LuaSocket step, the README has a "BizHawk on Linux" part, and the bridge's console message names `lua-socket` next to `lua54-socket`.

Debian 13's `lua-socket` works with BizHawk 2.11.1: the real bridge connected to the app from a container and reported a made-up cartridge. No party was read there, and Ubuntu was not run, which the README says.

Decisions and checks are in the [report](../assets/159-bizhawk-linux-wording-report.md).
