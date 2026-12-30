# Decision report: Read Radical Red's location names from the ROM

Ran in auto mode. The design was already settled in [amendment 154](154-radical-red-location-names.md), so there was no grilling.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Where `test:local` runs the loader on the ROM | inside the hack check, or a separate run | inside the hack check, so a failure blocks the profile like any other hack failure | agent |
| Expected location names | in the profile, or in the check's code | `scripts/generate-profiles/rom-locations.ts`, because profiles hold no names (§5.1) | agent |
| Script note for the last five names | FireRed-style only, or both styles | both styles; only FireRed-style adds the "FireRed has 109" warning | agent |
| `api/CHANGELOG.md` | add an entry, or leave it | left: the beta.1 section is filled in before the tag | agent |

## Checks

- `test:local` on the owner's 4.1 ROM passes for `radical-red-4.1`.
- `find-rom-tables` on the same ROM prints the same table as part 3, with 109 names ending `Celadon Dept.`.
- `bun run lint` and `bun run typecheck` pass. `bun test`: 2058 pass, 21 skip, 1 fail (`the Lua core runs under Lua 5.3 or 5.4`, because this machine has Lua 5.5).

## Audit

Council, 1 round, APPROVE. Only the Claude seat ran (`claude-opus-5-6`: 9). Gemini skipped (5h quota 1% left), GPT skipped (17 Copilot credits left). No problems raised.

## Not checked

CI was not run (this ticket ran as a child of wayfinder-master). No live emulator run; the ROM was read from the file.
