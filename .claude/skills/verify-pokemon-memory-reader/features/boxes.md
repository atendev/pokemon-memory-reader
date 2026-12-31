# Boxes

## Sub-features

A tab per PC box, a grid of 30 slots, a detail card for the selected slot. Also `GET /api/v2/boxes` and `/api/v2/boxes/<n>`.

## How to get to it (user POV)

Select **Boxes** (`#/boxes`), then a Pokémon in the grid.

## Driving it with verify.ts

```sh
bun $V launch out/verify/boxes server/test/fixtures/emerald-us-1.0/boxes-filled
bun $V check out/verify/boxes
bun $V shot out/verify/boxes boxes out/verify/boxes/evidence/grid
bun $V shot out/verify/boxes boxes out/verify/boxes/evidence/slot 'button[aria-label^="Slot 1:"]'
bun $V stop out/verify/boxes
```

Proof: `boxes: matches golden`, and after the click a `BOX2, slot 1` card for a level 3 `WURMPLE`.

## Gotchas

A box number that doesn't exist answers 404 `not_found`. A stored Pokémon has no current HP or status, so the card shows dashes.
