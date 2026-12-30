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

## Answer

RetroArch gives the other boxes only on the mGBA core, which maps SRAM banks 1-3 at `0x16000` (decided in auto mode). The adapter reads them there after a guard read of `0x1C000` shows nothing is mapped past them. Gambatte and SameBoy report them unreadable, and the README says so.

Excluded: reading past bank 0 with one long read on Gambatte, and trusting `0x16000` without the guard read, since SameBoy answers part of that range with WRAM.

See [the report](../assets/153-retroarch-gb-sram-size-report.md).
