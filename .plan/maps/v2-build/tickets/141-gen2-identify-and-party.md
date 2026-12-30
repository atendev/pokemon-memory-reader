---
type: task
blocked_by: [139]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:43:37Z
---

# Gen 2: identify the game and read the party

## What to build

Gen 2 profiles for Gold, Silver and Crystal (US), reference data, identification and the party decoder, per spec §5 and §6. Reuse what Gen 1 set up. Test against synthetic buffers. Real captures come in [Verify against real games](./148-verify-new-formats-on-real-games.md).

## Done when

- [ ] The generator writes the Gen 2 profiles from the pinned pret commits.
- [ ] A synthetic Gen 2 game identifies, and `/api/v2/party` returns it.
- [ ] Tests pass in CI.
