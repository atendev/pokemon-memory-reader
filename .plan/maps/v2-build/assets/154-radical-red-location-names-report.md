# Decision report: Radical Red location names: ROM table or vanilla?

Ticket: [154](../tickets/154-radical-red-location-names.md). Result: [amendment 154](./154-radical-red-location-names.md). Type: grilling, auto mode. Gates: wayfinder-runner's own.

## Decisions

The main thread wrote the questions and recommendations. The grilling subagent (opus) answered in the owner's place in one round and marked nothing as needing the owner.

| # | Question | Options | Choice | By |
| --- | --- | --- | --- | --- |
| 1 | Where the names come from | ROM table; `"vanilla"`; `"vanilla"` with overrides in the profile | ROM table | recommended, accepted |
| 2 | How the first ID is stated | `firstId` on `locations`; on every table; fixed 88 in code; padded base | `firstId` on `locations`. The subagent added the `0xFD` bound | recommended, extended |
| 3 | Letter case | As the ROM holds it; upper case | As the ROM holds it. The subagent added that clients match on `id` | recommended, extended |
| 4 | What `find-rom-tables` prints | Table capped at 109; table without that cap; `"vanilla"` | Table capped at 165, with a note when the count isn't 109. A cap of 109 would hide a longer table | recommended, changed |
| 5 | Work | One build ticket that blocks 148 | As recommended, with more tests | recommended, extended |

## Facts checked for this ticket

Read from the owner's Radical Red 4.1 and FireRed 1.0 ROMs with throwaway scripts that aren't in the repo. Part 2 of the amendment lists the results. The app's own `readText` and `judgeNames` accept all 109 names. The full loader wasn't run on this table, because it can't take a first ID yet.

Not checked: whether a player can reach the two maps named `Oak‘s Lab`, and how the names look in the running game.

## Audit

Council round 1: APPROVE. Claude `claude-opus-5-6` scored 9 with no problems. Gemini was skipped (1% of its 5-hour quota left) and GPT was skipped (17 Copilot credits left). None declined.
