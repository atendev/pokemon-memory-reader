# Decision report: Radical Red: read names and species data from the ROM

Ran in auto mode. "Agent" means decided without the owner.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Location names | ROM table, or `"vanilla"` | `"vanilla"`: the ROM's names start at map section 88 and a name table can't state a first ID. Reference names are upper case, the hack's mixed case. Follow-up ticket surfaced | agent |
| Move count | the script's 1023, or 1004 | 1004: later entries are debug menu text | agent |
| `cfru` `addresses`, `bag`, `player`, `constants` schemas | here, or ticket 145 | here, so the profile loads | agent |
| Viewer notes for unavailable `locations` and `moveData` | here, or ticket 145 | ticket 145 | agent |
| `{POKEBLOCK}` glyphs | in the reference charmap, or the ROM name charmap only | ROM name charmap only, or Radical Red's item table fails | agent |
| Generator deleting the hand-written profile | - | `HAND_WRITTEN` in `plan.ts` | agent |
| Hack check | base signature only, or also the hack's own | also the hack's own, because a wrong word had passed | agent, from the audit |
| `ROM_FIELDS` for hacks | every Pokémon, or by source | level only for boxes; ability and types only for party structs and box records | agent, from the audit |

## Check 1 of amendment 143 part 10

Run on the owner's 4.1 ROM and a copy of the save, in mGBA 0.11 on a virtual screen, in the overworld.

- `status`: `radical-red-4.1`, `match` `exact`, `signature` `match`, crc32 `fba55dd8`, every declared table `rom`.
- No `RHHEXP` in `0x08000100`. The three signature words and the three trainer table pointers match the profile.
- `0x0203988C`: the five pockets sit back to back from `0x0203BB20` with capacities 450, 75, 50, 128, 75.
- The bag starts with item `0x0D` and `0x6E`, quantity 1 each. The key at save block 2 `+0xF20` is 0 in this save, so this read doesn't show whether quantities are XORed. Ticket 145 or 148 should not rely on it.

## Audit

Council, 2 rounds, APPROVE. Only the Claude seat ran (`claude-opus-5-6`: 5, then 9). Gemini skipped (5h quota 1% left), GPT skipped (17 Copilot credits left). No minor problems declined.

- Round 1: the profile's third signature word was wrong; no shared-header test; the hack check ignored the hack's own signature; golden rules marked values read from RAM as ROM-dependent. All fixed.
- Round 2: no problems.

## Not checked

CI was not run (this ticket ran as a child of wayfinder-master). Locally, typecheck and lint pass and one test fails because this machine has Lua 5.5.
