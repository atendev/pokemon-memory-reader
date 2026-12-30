---
type: task
blocked_by: [139, 141]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:12:26Z
---

# Anonymize Gen 1 and Gen 2 captures

## What to build

`fixture:capture --anonymize` accepts only Gen 3 (see [Fixture capture tool](./092-fixture-capture-tool.md)). Make it anonymize Gen 1 captures as well, using the decoder built in [Gen 1: identify the game and read the party](./139-gen1-identify-and-party.md), and Gen 2 captures once [Gen 2: identify the game and read the party](./141-gen2-identify-and-party.md) is built. Real captures in [Verify against real games](./148-verify-new-formats-on-real-games.md) need it.

## Done when

- [ ] A synthetic Gen 1 and Gen 2 capture is anonymized, and no owner name or ID stays in the fixture or golden.
- [ ] Tests pass in CI and no ROM bytes are committed.
