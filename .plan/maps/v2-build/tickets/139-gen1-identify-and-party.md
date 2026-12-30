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
