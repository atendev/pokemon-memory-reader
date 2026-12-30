# Anonymize Gen 2 player, box and battle regions: decision report

All decisions were made by the implementer in auto mode. No questions went to the owner.

| Question | Options | Choice | Who |
|---|---|---|---|
| Ticket 142 already added the player, box and battle rewrites. What is left? | rewrite the anonymizer; prove "Done when" and change no code | Only the test: it now checks that all five resources are decoded and that the player name and ID are replaced. | implementer |
| Is the rival's name replaced? | yes; no | No, as ticket 142 and Gen 1 decided. The player chooses it, so it can be personal. | earlier decision, unchanged |

## Audit

- Round 1, `claude` (claude-opus-5-6): APPROVE, 9, no problems.
- `gemini` skipped (5-hour quota at 1%). `gpt` skipped (17 Copilot credits left).

No problem was declined.

## Checks

CI run 52779165446 passed on 1d21517. Locally, typecheck and lint pass. `bun test`: 2088 pass and 1 fails, the Lua version check, because this machine has Lua 5.5.

Removing the player name, player ID, party OT name, opponent party, current box or saved box rewrite each makes the new test fail. Nothing was checked against a real game.
