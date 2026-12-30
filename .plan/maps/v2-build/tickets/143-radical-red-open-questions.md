---
type: grilling
blocked_by: []
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:27:01Z
---

# Which Radical Red layout questions are still open?

## Question

Radical Red 4.1 is the CFRU hack v1 supported. Settle what still blocks building it: PP for boxed Pokémon ([box layout](./061-cfru-box-storage-layout.md)), trainer B's ID in `ExtensionState.trainerBTrainerId`, the `RHHEXP` refusal and `expansion_rom` in `/manual-picks`, and the CFRU items in spec §17.

## Done when

- [ ] Each item above has a decision, written as a spec amendment in `../assets/`.
- [ ] Anything that needs the owner's ROM is named, with the command to run.

## Handoff

Branch `t3/radical-red-open-questions`. This `wip:` commit holds everything. Context reached 270k tokens before the audit.

**Done.** Two grilling rounds, 15 questions, all answered by the `opus` stand-in (decided in auto mode). None needs the user. The full amendment is in [assets](../assets/143-radical-red-open-questions.md).

**Left, in order.**
1. Council audit, round 1. No round is used. Check first the CFRU facts marked by hand count: the `ExtensionState` offset and part 3's bits.
2. Write `../assets/143-radical-red-open-questions-report.md`, with the decisions and the audit verdict. Tell the owner about the weather loss in part 4, which they can reverse before the npm publish.
3. Point tickets 144, 145 and 148 at the amendment, using its part 11.
4. Add `## Answer`, tick Done when, delete this section, commit, push, return `DONE`. Leave `map.md` alone.

**Stand-in changed my recommendation on:** the frontier ID list (five, not three), a null slice against a failed request in the scan, permanent hail, the trainer row walk, and the owner's ROM being needed in 144.

**Checked.** The read commands reach `/debug/read` and answer `not_connected` with no emulator. Nothing was read from a Radical Red ROM.

**Read first.** The amendment, then `061-cfru-box-storage-layout.md` in assets. CFRU source: clone `b637a27` of Skeli789/Complete-Fire-Red-Upgrade.
