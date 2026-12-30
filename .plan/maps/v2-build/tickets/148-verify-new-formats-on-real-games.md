---
type: task
blocked_by: [140, 142, 145, 147, 149, 155, 157, 158, 162]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T16:34:17Z
---

# Verify the new formats against real games

## What to build

HITL. Capture tier 1 fixtures for Gen 1, Gen 2 and CFRU, check them on screen, and lift each `supported` flag, as [the Gen 3 capture ticket](./120-capture-tier1-fixtures-and-lift-supported.md) did. ROMs needed: Red (US 1.0), Crystal (US 1.1), Radical Red 4.1. Blue, Yellow, Gold and Silver get smoke checks. Gen 2 header checksums are public values that no one has read from a ROM. Check Gold and both Crystals, and add Silver's `identify.header`, which is missing ([Gen 2 party](./141-gen2-identify-and-party.md)).

Run `wizard.sh`-style steps for the owner and never commit ROM bytes.

For Radical Red, follow part 10 of [amendment 143](../assets/143-radical-red-open-questions.md): check 2 (a battle against two trainers), the values inherited from FireRed, and the first box capture.

For Gen 1 and Gen 2 boxes, make the checks in [amendment 152](../assets/152-gen1-gen2-boxes.md) §6: a box after a withdrawal, a new game before its first box change or save, and the title screen.

## Done when

- [ ] Red, Crystal and Radical Red have verified goldens.
- [ ] `docs/coverage.md` shows the new flags.
- [ ] A format without verified fixtures stays `supported: false`.
