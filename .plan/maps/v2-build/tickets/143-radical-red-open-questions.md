---
type: grilling
blocked_by: []
assets: [../assets/143-radical-red-open-questions.md, ../assets/143-radical-red-open-questions-report.md]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:27:01Z
---

# Which Radical Red layout questions are still open?

## Question

Radical Red 4.1 is the CFRU hack v1 supported. Settle what still blocks building it: PP for boxed Pokémon ([box layout](./061-cfru-box-storage-layout.md)), trainer B's ID in `ExtensionState.trainerBTrainerId`, the `RHHEXP` refusal and `expansion_rom` in `/manual-picks`, and the CFRU items in spec §17.

## Done when

- [x] Each item above has a decision, written as a spec amendment in `../assets/`.
- [x] Anything that needs the owner's ROM is named, with the command to run.

## Answer

Nothing still blocks building Radical Red. Every item is settled in [amendment 143](../assets/143-radical-red-open-questions.md), all decided in auto mode.

- **Boxed PP.** `Move.pp` is `null` in a `cfru` box, because the game stores none there. `maxPp` and `ppUps` stay filled. Excluded: reporting `maxPp` as `pp`, which shows a computed value as a stored one. (decided in auto mode)
- **Trainer B's ID.** Read script variable `VAR_SECOND_OPPONENT` at `0x0203B394`, because the game's own code reads it and some scripts never fill the `ExtensionState` field. Excluded: `ExtensionState.trainerBTrainerId`, and reading both. (decided in auto mode)
- **`RHHEXP`.** Every GBA identification scans for it first. A match ends as `unidentified` and fills `status.rom.expansion`. (decided in auto mode)
- **`/manual-picks`.** `POST` returns `expansion_rom` (409) after the `no_rom` check, and `GET` lists no candidates. (decided in auto mode)
- **Spec §17.** Items 4, 5, 6 and 11 are closed for CFRU, with changes to `Move.pp` and the bag. The hack-side work of item 11 goes to [ticket 144](./144-radical-red-rom-tables.md). (decided in auto mode)

The amendment also settles CFRU's battle flags, weather, terrain, spikes, bag location and the Radical Red profile, which the build needs. Part 10 lists every check that needs the owner's ROM, with commands. The first box capture is the exception: ticket 148's wizard fills in its arguments. Radical Red's source is closed, so CFRU facts stay expectations until those checks pass.

**Known loss.** Fog and strong winds report `null`, and the weather list can't grow within `/api/v2` once it ships. The owner can reverse this before the npm publish.

Audit: council APPROVE, round 1 of 5, Claude 8. Gemini and GPT were skipped for quota. [Report](../assets/143-radical-red-open-questions-report.md).
