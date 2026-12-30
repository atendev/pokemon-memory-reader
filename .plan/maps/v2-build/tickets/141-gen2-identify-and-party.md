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

- [x] The generator writes the Gen 2 profiles from the pinned pret commits.
- [x] A synthetic Gen 2 game identifies, and `/api/v2/party` returns it.
- [x] Tests pass in CI.

## Answer

Gold, Silver and Crystal (US 1.0 and 1.1) have generated profiles, `gen2-en.json` reference data, identification and a party decoder, tested on synthetic memory. CI run 52765053453 passed. Gen 2 stays unsupported until real captures in [148](./148-verify-new-formats-on-real-games.md). Silver has no header block, so it identifies by hash only. [Report](../assets/141-gen2-identify-and-party-report.md).
