# Trainer and bag

## Sub-features

Trainer name, ID, money, play time, badges and location; bag pockets with counts. Also `GET /api/v2/player` and `/api/v2/bag`.

## How to get to it (user POV)

Select **Trainer & bag** (`#/trainer`).

## Driving it with verify.ts

```sh
bun $V launch out/verify/bag server/test/fixtures/emerald-us-1.0/bag-all-pockets
bun $V check out/verify/bag
bun $V shot out/verify/bag trainer out/verify/bag/evidence/trainer
bun $V stop out/verify/bag
```

Proof: `player` and `bag` match their goldens. `Balls` lists a Poké Ball and a Great Ball, and `Berries` lists `ORAN BERRY ×2`.

## Gotchas

The screenshot is one viewport tall, so lower pockets appear in the `.txt` only.
