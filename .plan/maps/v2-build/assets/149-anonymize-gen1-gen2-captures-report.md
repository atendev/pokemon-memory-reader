# Anonymize Gen 1 and Gen 2 captures: decision report

All decisions were made by the implementer in auto mode. No questions went to the owner.

| Question | Options | Choice | Who |
|---|---|---|---|
| How are Gen 1 and Gen 2 IDs replaced? | XOR with a random key, as Gen 3; fixed stand-in IDs | Fixed IDs: 10000 for the owner, 20000 for anyone else. A publicly known ID XORed with a key would give the key away. | council round 1 (claude), implementer |
| Gen 2 captures no player ID. What do its OT IDs become? | Declare a player region now; all 10000 | All 10000. Nothing in Gen 2 decodes ownership yet. | implementer |
| Which names change? | Player and OT names; also nicknames and rival name | Player and OT names, written as `ANON`, as in Gen 3. | implementer |
| Which slots are rewritten? | Filled slots; every slot | Every slot, since slots past the count can still hold old data. | implementer |

## Audit

- Round 1, `claude` (claude-opus-5-6): DISAPPROVE, 5. Two blocking problems, both ways to recover the XOR key: Gen 1 map data sharing the opponent's party, and Gen 2 in-game trade IDs. Both fixed. Two minor problems, both fixed (IDs 0 and 65535 stayed; the append test used identical frames).
- Round 2, `claude` (claude-opus-5-6): APPROVE, 9, no problems.
- `gemini` skipped (5-hour quota at 1%). `gpt` skipped (17 Copilot credits left).

No minor problem was declined.

## Checks

CI run 52768869718 passed on f51912f. Locally, typecheck and lint pass. `bun test` has one failure, the Lua version check, because this machine has Lua 5.5 as its default.

## Left open

- The Gen 2 player, bag, boxes and battle ticket adds regions that hold names and IDs. The anonymizer only rewrites regions it lists.
- Gen 3 still XORs with a key. A fixed in-game trade ID in a Gen 3 party would reveal it the same way. Not changed here.
