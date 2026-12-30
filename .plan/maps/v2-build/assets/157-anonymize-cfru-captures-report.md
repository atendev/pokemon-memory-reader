# Anonymize CFRU fixture captures: decision report

All decisions were made by the implementer in auto mode. No questions went to the owner.

| Question | Options | Choice | Who |
|---|---|---|---|
| How are CFRU IDs replaced? | A new scheme; the Gen 3 stand-ins | The Gen 3 stand-ins: 10000 owner, 20000 others, with `tid ^ sid` kept. | implementer |
| Which names change? | Player and OT names; also nicknames and box names | Player and OT names only, as in Gen 1 to 3. | implementer |
| Which box slots are rewritten? | Filled slots; every byte of each region | Every slot with a personality or OT ID, in all four memory runs. | implementer |
| What happens to the "format not supported" refusal? | Keep; remove | Removed, since all four data formats are now covered. | implementer |

## Audit

- Round 1, `claude` (claude-opus-5-6): APPROVE, 9, no problems.
- `gemini` skipped (5-hour quota at 1%). `gpt` skipped (17 Copilot credits left).

No minor problem was declined.

## Checks

Typecheck and lint pass. `bun test`: 2041 pass, 21 skip, 1 fail, the Lua version check, because this machine has Lua 5.5 as its default. CI was not run. Nothing ran against a real game.
