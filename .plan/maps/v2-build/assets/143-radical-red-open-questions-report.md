# Which Radical Red layout questions are still open?: decision report

Audit: council APPROVE in round 1 of 5, on one seat. Claude (`claude-opus-5-6`) 8. Gemini was skipped after two failures, both "Individual quota reached". GPT was skipped because Copilot had 17 credits left, below the limit of 20. No blocking problems. Four minor ones, all fixed, none declined.

## For the owner

Fog and strong winds report `weather: null`. The API's weather list is closed, so no name can be added within `/api/v2` once it ships. To change this, decide before the npm publish. The default is to leave it.

## Decisions

The main thread asked 15 questions in two rounds. An `opus` stand-in answered in the owner's place, and none needed the owner. The table groups the answers. Reasons and sources are in the [amendment](./143-radical-red-open-questions.md).

| Question | Choice | Turned down | Part |
| --- | --- | --- | --- |
| PP of a boxed Pokémon | `null` | `pp = maxPp` | 1 |
| Where trainer B's ID comes from | script variable at `0x0203B394` | the `ExtensionState` field, or both | 2 |
| Battle flags | a separate `cfru` table | reusing Gen 3's | 3 |
| Trainer IDs with no table row | five, `0x395` to `0x399` | three | 3 |
| Weather the API has no name for | `null` | new enum values in this release | 4 |
| Permanent hail (`0x100`) | counts as hail | none recorded | 4 |
| Bag location | one `sBagRegularItems` address plus five capacities | offsets in save block 1 | 5 |
| `RHHEXP` scan | first, on every GBA identification | none recorded | 6 |
| A failed scan request | retry, while an empty reply gives `null` and goes on | none recorded | 6 |
| Picks on an expansion ROM | refused with 409, saved picks kept but not applied | none recorded | 7 |
| Spec §17 for CFRU | items 4, 5, 6 and 11 closed | none | 8 |
| The end of the trainer table | walk the rows and print the edge for review | none recorded | 9 |
| The owner's ROM | ticket 144 needs it for the release gate | none recorded | 10 |

The stand-in changed the main thread's recommendation on five points: the trainer ID list, the failed scan request, permanent hail, the trainer row walk, and needing the ROM in ticket 144.

## Audit problems

1. Several ROM steps had no command. Fixed: part 10 has commands for the table finder, the ledger row, and the badge and rival checks, and says which ticket supplies each tool that doesn't exist yet. The box capture's arguments come from ticket 148's wizard.
2. The SHA-1 step had no runnable command. Fixed in part 10.
3. A `ram_locs.h` citation was one line off. Fixed.
4. The text didn't say what the Battle Circus weather bit gives on its own. Fixed: it is masked off, so it gives `none`.

## Checks

- Before the audit, the main thread checked the hand-counted facts against CFRU `b637a27`: the `ExtensionState` field at offset `0x34` (`0x03000F5C`), the battle flags, weather bits, terrain values, spikes bits, bag address and capacities, `0x0203B394`, and trainer IDs `0x395` to `0x399`. All matched.
- Nothing was read from a Radical Red ROM.
- `bun test`, the type check and the linter weren't run, because only plan files changed.

## Gates

Skipped as a wayfinder-master child: the commit and merge question, and CI. `map.md` was left for the master.
