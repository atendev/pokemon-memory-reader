# Ticket 167: Radical Red two-trainer and rival checks

Radical Red 4.1 in mGBA 0.11 on the owner's save, 2026-12-31. The app ran with `--debug`, and a script logged `/api/v2/battle` and the reads of amendment 143 part 10 once a second. The log and save stay on the owner's machine.

| Battle | App showed | Raw reads | Owner |
| --- | --- | --- | --- |
| Early rival | trainer 331, class 81, `Green` | flags `0x0000000c` | name matches |
| Later rival | trainer 334, class 89, `Green` | flags `0x0000000c` | not asked, same name as the first |
| Two trainers | trainer 126, class 59, Lass `Ann`, and trainer 482, class 88, Gentleman `Brooks` | flags `0x0020000d`; `0x0203B394` and `0x03000F5C` both `e201` (482) | both names match |

## Not checked

- The champion class, the third class that shows the saved rival name.
- Weather and terrain: both read 0 in the two-trainer battle.

## Seen, not followed up

In the early rival battle, the name and prize money were `null` from 03:00:48 to 03:01:29, all on turn 1, then filled in. Other trainer battles filled in within 2 seconds. The owner may have been in the opening dialog.
