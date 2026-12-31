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

- [x] Red, Crystal and Radical Red have verified goldens.
- [x] `docs/coverage.md` shows the new flags.
- [x] A format without verified fixtures stays `supported: false`.

## Progress

- 2026-12-30: waiting on the owner to run `.handoff/wizard-148.sh` in the `t3/verify-new-formats-real-games` worktree. It is not in git.
- Header checksums read from the owner's ROMs match for Red, Blue, Yellow, Gold and Crystal 1.1. Silver's (`0x0DAE`) was added. The owner has no Crystal 1.0 ROM, so `0x129F` stays unconfirmed.
- Dry run on a virtual screen (mGBA 0.11, no save): Red, Blue, Yellow, Gold, Silver and Crystal 1.1 identify as `exact`. At the title screen every box reads as empty, and Gen 1 and Gen 2 names read as `U+FFFD` characters.
- The capture tool reads built-in profiles only, so the wizard sets `features.boxes: true` in the built-in Radical Red profile, replacing the temporary user profile of amendment 143 part 10. After the owner's approval, make it permanent through the generator, or revert it.
- After the wizard: check the goldens, run `biome format --write` on them, set `fixture: "full"` on the three primary profiles, lift `gen1`, `gen2` and `cfru` in `server/src/format/support.ts` where all tier 1 states are approved, run `bun run coverage`, then audit.
- 2026-12-30, owner's Red run: saved boxes read as unreadable because mGBA's `sram` domain returns `0xFF` while the game has cartridge RAM switched off. This hit every Game Boy box read through the mGBA bridge, and Gen 2's current box. The shim now reads cartridge RAM from `emu:saveStateBuffer(2)`, which matched the owner's `.sav` on mGBA 0.11. mGBA 0.10 and BizHawk were not checked. A running mGBA keeps the old script until restarted.
- Red's `boxes-filled` draft was taken with the gated read and needs a new capture. The SRAM bytes in the fixtures approved before the first box change are `0xFF` too, and their goldens don't use them.
- `battle.turn` is `null` for Gen 1 by design (spec §7.8) and golden checks accept it. The wizard's turn warning, its turn-counter stage and its second battle printout were wizard faults, now removed.
- 2026-12-30: `fixture:approve` refused every Radical Red golden with moves, because the matrix asks for `moves` and the names and move data under it come from the hack's ROM. Approval now records the fields under such a path that a fixture holds, and the guard asks for those (`narrowToFixture`). Official profiles are unchanged, and naming a ROM field outright is still refused.

## Answer

Red (US 1.0), Crystal (US 1.1) and Radical Red 4.1 have verified tier 1 goldens, and `gen1`, `gen2` and `cfru` are supported. Blue, Yellow, Gold and Silver passed the owner's smoke checks, and Silver now has a header block. The mGBA bridge reads Game Boy cartridge RAM from a save state, because the `sram` domain returns `0xFF` while the game has RAM switched off. The owner deferred the Radical Red two-trainer and rival battle checks. Crystal 1.0's header checksum, and mGBA 0.10 and BizHawk cartridge RAM reads, are unchecked. [Report](../assets/148-verify-new-formats-on-real-games-report.md).
