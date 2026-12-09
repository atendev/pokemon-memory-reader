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

## Answer

Sequence files hold a full frame 0 and per-frame byte patches inside it, with a `sha256` per frame, under the 1 MB cap. Each sequence has a separate golden, `<slug>.sequence.expected.json`, with full `resources` per frame and `verified` paths like `frames[2].battle.active`. A test calls `adapter.advance()` between ticks. `--append` reads the live state, diffs it against the last frame and rewrites the draft, and it refuses without writing when the file would pass 1 MB. A new `fixture:approve` command promotes a draft and refuses ROM-dependent nulls and anonymized fields; only the owner runs it. Invalid frames such as the intro frame come from a test helper at replay time and never go in the file. Excluded: full regions in every frame (too big), diff-only goldens, assertion-only sequences, a `--mutate` capture flag, hand-editing as the approval path, and an `approvedBy` stamp. Built in [ticket 131](./131-sequence-fixtures-append-and-approve.md). [Amendment](../assets/130-sequence-fixtures-and-draft-approval.md).
