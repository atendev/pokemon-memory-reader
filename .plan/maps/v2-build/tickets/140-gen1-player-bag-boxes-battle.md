---
type: task
blocked_by: [139]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:43:37Z
---

# Gen 1: player, bag, boxes and battle

## What to build

The other Gen 1 resources, with boxes read from SRAM, per spec §6.4, §6.5 and §7. Shapes come from [player and bag](./017-player-and-bag-shapes.md). Test against synthetic buffers. Real captures come in [Verify against real games](./148-verify-new-formats-on-real-games.md).

## Done when

- [x] `player`, `bag`, `boxes` and `battle` decode from synthetic Gen 1 data.
- [x] Each resource passes its schema, and unsupported values give the spec's reason code.
- [ ] Tests pass in CI. (Not run in CI: this branch has none. Local results are in the report.)

## Answer

The Gen 1 `player`, `bag`, `boxes` and `battle` decoders are built and tested on synthetic data. The current box comes from WRAM and the other eleven from SRAM. Gen 1 stays unsupported until real captures, so the four resources answer 503 `unsupported`, and bad data answers 503 `no_data`. Battle outcomes are `unknown` until fixtures. Decided in auto mode, see the [report](../assets/140-gen1-player-bag-boxes-battle-report.md).

Excluded: ghost mons left in boxes by withdrawals and SRAM that was never initialised, which spec §6.5 doesn't cover, and boxes past 8 KB of SRAM on RetroArch.
