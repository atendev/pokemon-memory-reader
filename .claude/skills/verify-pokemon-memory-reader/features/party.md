# Party

## Sub-features

Up to six cards with nickname, species, level, HP bar, item, ability and status. Also `GET /api/v2/party`.

## How to get to it (user POV)

Open the viewer. Party is the first screen (`#/party`).

## Driving it with verify.ts

```sh
bun $V launch out/verify/party
bun $V check out/verify/party
bun $V shot out/verify/party party out/verify/party/evidence/party
bun $V stop out/verify/party
```

Proof: `party: matches golden`, and six cards, the first `AA` / `TORCHIC`, `Lv. 8`, `11 / 25`, status `poison`, with the sidebar saying `Connected`.

## Gotchas

Sprites are letter tiles because no icon pack is installed.
