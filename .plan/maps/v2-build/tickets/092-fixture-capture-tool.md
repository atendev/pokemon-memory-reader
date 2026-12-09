---
type: task
blocked_by: [091]
---

# Fixture capture tool

## What to build

HITL for its real run, because it needs the owner's emulator and ROM. Spec §12.4. Build the capture tool that records live-memory slices into the fixture format from a running adapter, then run it with the owner on an Emerald US 1.0 party and write the first real fixture. Don't capture or commit ROM bytes. Ask the owner when the emulator and ROM are free.

## Acceptance criteria

- The tool is covered by tests against the fake bridge.
- The owner confirms the first real fixture decodes to the party they saw in the game.
- No ROM bytes are in the repo, and the fixture passes the rejection test from the fixture ticket.

## Answer

`bun run fixture:capture <profile-id> <state-slug>` captures live memory through the app's own selector and writes a fixture plus a draft golden. It has `--anonymize` (Gen 3) and `--from-dump`, and it refuses a ROM that isn't the requested profile. Tests run against the fake bridge. The owner ran it on Emerald US 1.0 with mGBA and confirmed the party and player against the game, and `full-party-status`, `smoke-party` and `smoke-player` are committed. No ROM bytes are in the repo, and the fixtures pass the 091 rejection test. Excluded: `--append` and sequence fixtures, moved to [130](./130-sequence-fixtures-and-draft-approval.md). [Report](../assets/092-fixture-capture-tool-report.md).
