---
type: decision
blocked_by: [092]
---

# Sequence fixtures and draft approval

## What to build

Surfaced by [Fixture capture tool](./092-fixture-capture-tool.md). The owner left `--append` unbuilt. Settle two things before building it. First, the sequence-fixture file format: how a capture holds several ticks (spec §12.1 sets a 1 MB cap), what a golden for a sequence looks like, and how `SliceAdapter` replays it in order. Second, how a draft golden is approved: today the owner renames `.expected.draft.json` and lists `verified` by hand, and a sequence needs a way to say which tick a field was checked on.

## Acceptance criteria

- The sequence-fixture schema and golden shape are written down, with the capture command's flags.
- The approval step for a draft is written down, including who promotes it.
- A build ticket exists for `--append` and sequence replay.
