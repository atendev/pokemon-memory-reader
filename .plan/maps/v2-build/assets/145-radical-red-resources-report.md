# Decision report: Radical Red: party, player, bag, boxes and battle

Ran in auto mode. "Agent" means decided without the owner.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Sharing with Gen 3 | copy the decoders, or give the Gen 3 ones per-format rules | shared: one Pokémon builder, party, player, bag and battle reader, with CFRU rules passed in; CFRU has its own box reader | agent |
| Ball items | every CFRU ball type, or the first twelve | types 0 to 11 give item `type + 1` (CFRU source order); later types give `null`, since no source confirms Radical Red's item IDs | agent |
| No ROM access note | a new status field, or the missing header | shown when a game is loaded and `status.rom.title` is null, so no API change | agent |
| Notes for unreadable `locations` and `moveData` (left by ticket 144) | add, or leave | added | agent |
| Test ROMs of 0x400 bytes | guard the longer first read, or grow the synthetic ROM | grown to 0x800: a real GBA ROM always holds the scan window | agent |

## Audit

Council, 2 rounds, APPROVE. Only the Claude seat ran (`claude-opus-5-6`: 7, then 9). Gemini skipped (5h quota 1% left), GPT skipped (17 Copilot credits left). No minor problems declined.

- Round 1: `field.weather` didn't say what `null` covers (blocking); three test gaps (opponent PP, bridge caps with boxes on, frontier trainer fill). All fixed.
- Round 2: no problems.

## Not checked

- CI was not run (this ticket ran as a child of wayfinder-master). Locally, lint and typecheck pass, 2027 tests pass and one fails because this machine has Lua 5.5.
- Nothing ran against a real game or a browser. Every CFRU fact stays unconfirmed until ticket 148.
