---
type: task
blocked_by: [144]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:12:26Z
---

# Radical Red: party, player, bag, boxes and battle

## What to build

The CFRU decoders over the [plain party layout](./060-radical-red-plain-pokemon-layout.md) and the [box layout](./061-cfru-box-storage-layout.md), following the answers from [the open questions](./143-radical-red-open-questions.md). Add the viewer notes for an expansion-ROM refusal and missing ROM access. Test against synthetic buffers. Real captures come in [Verify against real games](./148-verify-new-formats-on-real-games.md).

Follow [amendment 143](../assets/143-radical-red-open-questions.md), parts 1 to 7, and the `cfru` schemas in part 9.

## Done when

- [ ] All five resources decode from synthetic CFRU data.
- [ ] An expansion ROM is refused with the spec's reason, and the viewer says so.
- [ ] Tests pass in CI.
