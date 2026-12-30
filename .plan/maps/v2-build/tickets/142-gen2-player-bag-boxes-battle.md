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

- [ ] `player`, `bag`, `boxes` and `battle` decode from synthetic Gen 2 data.
- [ ] Each resource passes its schema.
- [ ] Tests pass in CI.
