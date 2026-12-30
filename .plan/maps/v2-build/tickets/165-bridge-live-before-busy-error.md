---
type: task
blocked_by: [164]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T16:28:41Z
---

# Don't report a bridge as live before its busy error arrives

## What to build

The app treats a bridge as live as soon as it connects, before the `busy` error arrives, so while another client holds the bridge the log flaps between states about ten times. Report a bridge as live only once it has answered. See [the report](../assets/164-bizhawk-bridge-busy-after-force-close-report.md).

## Done when

- [ ] A test covers a bridge that answers `busy`: it is never reported as live.
- [ ] Tests pass in CI.
