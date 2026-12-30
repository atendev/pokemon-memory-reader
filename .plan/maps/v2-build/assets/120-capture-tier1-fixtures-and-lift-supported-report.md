# Capture tier 1 fixtures and lift the `supported` flags: report

## ROM revisions used

Hashes only. No ROM or ROM bytes are committed. All captures in mGBA.

| Profile | Revision | ROM SHA-1 | Captures |
| --- | --- | --- | --- |
| emerald-us-1.0 | BPEE revision 0 | f3ae088181bf583e55daf962a92bb46f4f1d07b7 | 2026-12-09 (`full-party-status`, smoke), 2026-12-27, ticket 136 (battles), and 2026-12-30 (`trainer-battle-turn-1` again) |
| firered-us-1.0 | BPRE revision 0 | 41cb23d8dccc8ebd7c649cd8fbb58eeace6e2fdc | 2026-12-30, 8 tier 1 and `proves-turn-counter` |
| ruby-us-1.1 | AXVE revision 1 | 610b96a9c9a7d03d2bafb655e7560ccff1a6d894 | 2026-12-30, 8 tier 1 and `proves-turn-counter` |

The owner compared each draft with the game's screens in `.handoff/wizard-120.sh` and approved it. `biome format` then reformatted the goldens' JSON; no value changed.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Which Ruby revision is primary, with no 1.0 ROM? | Ruby 1.1, get a 1.0 ROM, FireRed only | Ruby 1.1 (spec §12.6 and the coverage matrix) | Owner |
| Which formats to lift? | per format | `gen3` only. Gen 1, Gen 2 and CFRU have no profiles to capture with | Spec §12.8 |
| Profile `fixture` level for the three captured profiles | keep, or `full` | `full`, so the guard fails if a tier 1 fixture goes missing | Claude |
