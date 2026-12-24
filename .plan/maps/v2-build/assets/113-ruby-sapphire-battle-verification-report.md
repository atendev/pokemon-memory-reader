# 113 Ruby and Sapphire battle verification

Run 2026-12-24 with the owner: Ruby US 1.1 (AXVE revision 1, SHA-1 610b96a9c9a7d03d2bafb655e7560ccff1a6d894, the profile's own hash), mGBA, the server from source at f2e7820 with `PMR_ASSUME_SUPPORTED=gen3`. A script logged `/api/v2/status` and `/api/v2/battle` on every change, polling each 0.4 s. The owner recorded the screen. Neither the log, the recording nor any ROM byte is committed.

Identification: `ruby-us-1.1`, match `exact`, signature `match`.

| Checked against the screen | Wild battles | Trainer battles (MAY, twice) |
| --- | --- | --- |
| Species and level | Wurmple 3 and 2, Poochyena 2 and 3, Zigzagoon 3 and 2 | Treecko 5 |
| Own HP | 20, 18 of 20; 17 of 20, then 19 of 22 | 18, 14, 10, 7, 0 of 20; 19 down to 2 of 22, then 4 of 24 |
| Moves and PP | Tackle 35 and 34 of 35, Growl 40 of 40, Mud-Slap on learning it | Tackle 33 to 29 of 35, Growl 39 and 38 of 40 |
| Outcome | `won`, `ran` | `lost`, then `won` |
| Prize | | 300 |

Foe HP is a bar with no number on screen, so it was checked only by the bar and the faint. No symbol or constant in the profile was wrong.

**Fixed here.** `trainers[0].className` was two replacement characters followed by ` TRAINER`. The game prints the PKMN ligature (bytes 0x53 0x54), and the reference generator skipped that `charmap.txt` line because it keeps only single quoted characters. It now maps the two bytes to `PK` and `MN`, for every Gen 3 game. `gen3-en.json` was regenerated. The fix was not re-run on the ROM.

**Filed.** For under a second at the start of one wild battle, the API showed the previous battle's active mons with the new opposing party. See [ticket 135](../tickets/135-stale-active-mons-at-battle-start.md).

Not exercised: Sapphire, Ruby 1.0 and 1.2, double battles, status, weather, screens and spikes, switching, catching.
