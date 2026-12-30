---
type: task
blocked_by: [147, 151]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:37:03Z
---

# Say what BizHawk on Linux needs

## What to build

Parts 3 to 5 of [amendment 151](../assets/151-bizhawk-linux-support-statement.md): the viewer, README and console message name the packages. Also run Debian's or Ubuntu's `lua-socket` with BizHawk. It starts only after the owner's smoke test in [BizHawk bridge](./147-bizhawk-bridge.md) passes on Linux.

## Done when

- [ ] The viewer, README and console message name the packages.
- [ ] The Debian or Ubuntu result is recorded.
- [ ] Tests pass in CI.
