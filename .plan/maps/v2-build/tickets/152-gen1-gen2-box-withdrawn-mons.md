---
type: grilling
blocked_by: [140]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:38:31Z
---

# How should Gen 1-2 boxes treat withdrawn mons and SRAM before the first box change?

## Question

Spec §6.5 ignores the box count, so Gen 1 boxes show withdrawn mons. Before the first box change, SRAM is uninitialised (bit 7 of `wCurrentBoxNum`). See [the report](../assets/140-gen1-player-bag-boxes-battle-report.md). Decide what `boxes` reports for Gen 1 and Gen 2 in both cases.

## Done when

- [ ] The decision is written as a spec amendment in `../assets/`, with any code change it needs named.
