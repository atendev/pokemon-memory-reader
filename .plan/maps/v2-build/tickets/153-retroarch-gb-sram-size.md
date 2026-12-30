---
type: task
blocked_by: [140]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:49:32Z
---

# RetroArch shows only the current Gen 1 box

## What to build

The RetroArch adapter gives Game Boy games 8 KB of SRAM (`server/src/adapter/retroarch/protocol.ts`), so only the current box is readable. Make the other boxes readable, or, if RetroArch can't give them, report them as unreadable and document it. See [the report](../assets/140-gen1-player-bag-boxes-battle-report.md). In Gen 2 the current box is in SRAM bank 1 too ([amendment 152](../assets/152-gen1-gen2-boxes.md) §4), so no Gen 2 box is reliably readable there today.

## Done when

- [ ] A fake RetroArch test shows every Gen 1 box read, or shows them reported unreadable.
- [ ] Tests pass in CI.
