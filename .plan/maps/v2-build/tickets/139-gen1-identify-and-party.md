---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:27:01Z
---

# Gen 1: identify the game and read the party

## What to build

Gen 1 profiles for Red, Blue and Yellow (US), reference data, identification and the party decoder, per spec §5 and §6, over the shapes from the [Pokemon schema](./016-pokemon-schema.md). Only a profile stub exists in `server/src/format/gen1`. Test against synthetic buffers. Real captures come in [Verify against real games](./148-verify-new-formats-on-real-games.md).

## Done when

- [ ] The generator writes the Gen 1 profiles from the pinned pret commits.
- [ ] A synthetic Gen 1 game identifies, and `/api/v2/party` returns it in the shared Pokémon shape.
- [ ] Tests pass in CI and no ROM bytes are committed.

## Answer

Built (decided in auto mode). `generate:profiles` writes `red-us-1.0`, `blue-us-1.0` and `yellow-us-1.0` from pinned pret symbols, `generate:reference` writes `gen1-en.json` from pokered and pokeyellow, and `server/src/format/gen1` decodes the party into the shared Pokemon shape. A synthetic Red game identifies by CRC32 or by header and serves `/api/v2/party` in tests. Gen 1 stays `supported: false` until [Verify against real games](./148-verify-new-formats-on-real-games.md), which also has to confirm the header checksums. Excluded: item names, bag, player, boxes and battle ([140](./140-gen1-player-bag-boxes-battle.md)). CI runs on the master branch. [Report](../assets/139-gen1-identify-and-party-report.md).
