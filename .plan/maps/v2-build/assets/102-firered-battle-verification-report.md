# 102 FireRed battle verification

Run 2026-12-24 with the owner: FireRed US 1.0 (BPRE revision 0, SHA-1 41cb23d8dccc8ebd7c649cd8fbb58eeace6e2fdc, the profile's own hash), mGBA 0.10.5, the server from source at 9e34b58 with `PMR_ASSUME_SUPPORTED=gen3`. A script logged `/api/v2/status` and `/api/v2/battle` on every change, polling each 0.4 s. The owner recorded the screen. Neither the log, the recording nor any ROM byte is committed.

Identification: `firered-us-1.0`, match `exact`, signature `match`, no bridge errors.

| Checked against the screen | Trainer battle (rival) | Wild battle |
| --- | --- | --- |
| Species and level | Bulbasaur 5, Charmander 5 | Bulbasaur 6, Pidgey 3 |
| Own HP | 21, 17, 14, 8, 2 of 21, then 4 of 23 | 23, 19, 16 of 23 |
| Moves and PP | Tackle and Growl, Tackle PP 34 and 32 of 35 | Tackle and Growl, Tackle PP 35 and 34 of 35 |
| Outcome | `won`, prize 80 | `won` |
| Level-up stats | 23/10/13/12/13/11 | |
| Stat stage | foe attack -1 after Growl | |

Foe HP is a bar with no number on screen, so it was checked only by the bar and the faint.

**Mismatch.** The game calls the rival GARY, the name this save gave them. The API's `trainers[0].name` is TERRY, the placeholder in the ROM trainer table. Class RIVAL, id 328 and the prize are right. No profile symbol or offset is wrong: the decoder has no rival-name lookup. Filed as ticket 134.

Not exercised: a loss, fleeing, catching, double battles, status, weather, screens and spikes, switching, FireRed 1.1 and LeafGreen.
