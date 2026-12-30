---
type: task
blocked_by: [140, 141, 152, 158]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:05:06Z
---

# Gen 2: player, bag, boxes and battle

## What to build

The other Gen 2 resources, with boxes read from SRAM, per spec §6.4, §6.5 and §7. Boxes follow [amendment 152](../assets/152-gen1-gen2-boxes.md) §1 to §4 where it differs from the spec: the current box is in SRAM, not WRAM. Test against synthetic buffers. Real captures come in [Verify against real games](./148-verify-new-formats-on-real-games.md).

## Done when

- [x] `player`, `bag`, `boxes` and `battle` decode from synthetic Gen 2 data.
- [x] Each resource passes its schema.
- [ ] Tests pass in CI. (Not run in CI: this branch has none. Local results are in the report.)

## Answer

The Gen 2 `player`, `bag`, `boxes` and `battle` decoders are built and tested on synthetic data. Boxes come from SRAM and follow amendment 152. The map section comes from a generated map to landmark table, because Gold and Silver keep none in RAM. Gen 2 stays unsupported until real captures, and battle outcomes are `unknown` until fixtures. The fixture anonymizer now covers the new regions. Decided in auto mode, see the [report](../assets/142-gen2-player-bag-boxes-battle-report.md).

Excluded: trainer names, which the game keeps only in ROM, and RetroArch's 8 KB of SRAM ([153](./153-retroarch-gb-sram-size.md)).
