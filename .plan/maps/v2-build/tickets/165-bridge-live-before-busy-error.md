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

- [x] A test covers a bridge that answers `busy`: it is never reported as live.
- [ ] Tests pass in CI.

## Answer

A bridge is reported as connected only once it has answered: the game message or `busy` that follows its hello. Until then the adapter publishes nothing new, so a held bridge is never usable or live, and one already marked busy stays busy while it reconnects. Spec §4.7 now says so. The protocol and the bridge scripts are unchanged.

A hello with no answer within 3 s now reports `unknown_bridge`, as a missing hello does (decided in auto mode). A wrong bridge or protocol mismatch is still reported at the hello.

Excluded: waiting a fixed delay after the hello for a `busy` that might follow. [Report](../assets/165-bridge-live-before-busy-error-report.md).

Not checked: a real emulator, and CI at the time of recording.
