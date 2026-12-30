# Decision report: tier 1 state content checks

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Where do the checks live? | a `shows` function on each state in `coverage.ts`, or a switch in the guard | on the state, beside its description | agent |
| Which tier 1 states are checked? | all 8, or only those the golden can prove | 7. `player-data` describes nothing the verified list doesn't already cover | agent |
| Sequence goldens | every frame, or any frame | any frame, as with verified paths | agent |
| Null turn counter | fail, or pass where the counter is unproven | Gen 3 needs turn 1. Other formats may hold null (spec §7.8) | agent |
| Special nickname | any party slot, or the first | the first, which the verified list names: anything but A-Z, 0-9 and space | agent |
| Filled boxes | | 2 or more. Gen 1-2 also need the current box filled | agent, after audit |
| Unknown status (null) | | is not a status condition | agent, after audit |
| Golden without a `resources` object | crash, or report it | reported as unreadable | agent, after audit |

## Audit

Council, round 2 of 5: Claude (claude-opus-5-6) APPROVE 9, Gemini (gemini-4-neon) APPROVE 10. GPT skipped: Copilot credits low. Round 1 found the last three rows above; all fixed. Declined: none.

## Checks

Fixture tests, typecheck, Biome and `bun run coverage --check` pass. The full suite has one failure, `the Lua core runs under Lua 5.3 or 5.4`: this machine has Lua 5.5.
