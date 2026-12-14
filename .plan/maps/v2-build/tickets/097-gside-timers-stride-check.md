---
type: task
blocked_by: [092]
---

# Check the `gSideTimers` stride against a real Emerald ROM

## What to build

[Gen 3 battle decoders](./068-gen3-battle-decoders.md) read `gSideTimers` with a 12-byte stride, taken from the 0x18 symbol size for two sides. pret master lists 11 members, so the stride is unconfirmed, and opponent spikes depends on it. Confirm it with a fixture captured by [the fixture capture tool](./092-fixture-capture-tool.md) from a real Emerald battle with spikes set on the opponent's side, then fix the decoder if the stride is wrong.

This needs the owner's Emerald ROM and an emulator, so it waits until the owner says they are available.

## Acceptance criteria

- A fixture from a real Emerald battle shows the opponent's spikes layers decoding to the in-game value.
- The stride is pinned by a test, and no ROM bytes are committed.

## Answer

The 12-byte stride is right. The owner captured an Emerald US 1.0 wild battle in mGBA after using Spikes twice, and the opponent's count sits at `gSideTimers` + 12 + 10. The golden `opponent-spikes.expected.json` lists it as verified, and changing the stride to 11 fails that replay. The owner's party had no Spikes user, so they wrote move 191 into their own first slot in `gBattleMons` for that battle. The game ran the move itself.

The capture also showed that no battle decoded: the decoder required `gEnemyPartyCount`, which pokeemerald, pokefirered and pokeruby only set from the trade code, so it is 0 or stale in a battle. The decoder now reads all six enemy slots and skips the cleared ones, which are zeros except `mail` = `0xFF`. The test fake now leaves memory that way. The profiles still declare the `gEnemyPartyCount` address, which nothing reads.

Excluded: verifying the player's moves in this golden, because the borrowed Spikes shows 33/20 PP.

Council audit, round 2: Claude 8, Gemini 9, both APPROVE. The GPT seat was skipped for quota.
