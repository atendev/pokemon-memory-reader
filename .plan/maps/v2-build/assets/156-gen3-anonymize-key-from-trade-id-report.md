# Gen 3 anonymize key from a trade ID: decision report

All decisions were made by the implementer in auto mode. No questions went to the owner.

| Question | Options | Choice | Who |
|---|---|---|---|
| How are Gen 3 IDs replaced? | Keep the XOR key and special-case known trade IDs; fixed stand-in trainer IDs | Trainer ID 10000 for the owner, 20000 for anyone else, as Gen 1 and 2. The secret ID is the new trainer ID XORed with the old `tid ^ sid`, so shininess holds (spec §12.4). | implementer |
| What happens with no player identity captured? | Refuse; treat every ID as the owner's | Every ID reads as the owner's, as Gen 1. | implementer |
| Keep `recoverGen3Key`, which made appended sequence frames reuse frame 0's key? | Keep; remove | Removed. The same memory now always anonymizes the same way, so the test for a random key per sequence went too. | implementer |

## What a fixture still shows

`tid ^ sid` for each trainer, which shininess needs. It does not give either ID. Someone who already knows the owner's trainer ID from elsewhere can work out the secret ID from it.

## Fixtures

Nothing was redone. The 30 fixtures under `server/test/fixtures` are not anonymized, so none holds a key. The one marked anonymized, `server/test/fixture/synthetic/emerald-us-1.0/two-mon-party.fixture.json`, was built by hand from the test encoder with invented IDs.

## Audit

- Round 1, `claude` (claude-opus-5-6): APPROVE, 9. One minor problem, declined: no CI run backs "Tests pass in CI". A child ticket runs no CI; it runs when the master thread merges.
- `gemini` skipped (5-hour quota at 1%). `gpt` skipped (17 Copilot credits left).

## Checks

Typecheck and lint pass. `bun test`: 2034 pass, 1 fail, the Lua version check, because this machine has Lua 5.5 as its default. CI was not run.
