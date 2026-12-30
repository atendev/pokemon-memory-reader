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

- [ ] `player`, `bag`, `boxes` and `battle` decode from synthetic Gen 1 data.
- [ ] Each resource passes its schema, and unsupported values give the spec's reason code.
- [ ] Tests pass in CI.
