# Battle

## Sub-features

Your battler with stats and moves, the opponent, the field, unrevealed opponent Pokémon, a red dot on the sidebar link. Also `GET /api/v2/battle`.

## How to get to it (user POV)

Start a battle in the game, then select **Battle** (`#/battle`).

## Driving it with verify.ts

```sh
bun $V launch out/verify/battle server/test/fixtures/emerald-us-1.0/wild-battle-turn-1
bun $V check out/verify/battle
bun $V shot out/verify/battle battle out/verify/battle/evidence/battle
bun $V stop out/verify/battle
```

Proof: `battle: matches golden`, `Wurmple` at `8 / 15` against `Poochyena` at `13 / 13`, and `Wild encounter`.

For trainer battles, use `trainer-battle-turn-1`. It shows `Opponent party` with hidden slots.

## Gotchas

`check` fails on `trainer-battle-turn-1` with five `battle.opponent.trainers[0]` differences. The golden was approved with no ROM, so those fields are `null`; the harness's zeroed ROM answers with `0` and blanks. It is a harness limit. Any other difference is real.
