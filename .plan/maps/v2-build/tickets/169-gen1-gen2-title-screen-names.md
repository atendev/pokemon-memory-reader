---
type: task
blocked_by: [148]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-31T03:20:20Z
---

# Fix garbled names at the Gen 1 and Gen 2 title screen

## What to build

At the title screen with no save, Gen 1 and Gen 2 names read as `U+FFFD` characters, while boxes read as empty. Found in the dry run of [ticket 148](./148-verify-new-formats-on-real-games.md).

## Done when

- [x] At the title screen the app shows no garbled names.
- [x] Tests pass in CI.

## Answer

Game Boy names now end at `0x00` as well as `0x50`, so the zeroed memory at the title screen reads as an empty player name, and an unnamed Gen 2 box is `null`, shown as `Box <n>`. Checked with no save on Red, Blue, Yellow, Gold, Silver and Crystal 1.1 in mGBA. Decided in auto mode. [Report](../assets/169-gen1-gen2-title-screen-names-report.md).
