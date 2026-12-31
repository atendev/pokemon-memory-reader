# Connection, settings and event stream

## Sub-features

The waiting screen with bridge downloads and adapter results, the sidebar status, saving settings, and `GET /api/v2/events` (what keeps the viewer live).

## How to get to it (user POV)

Start the program with no emulator to see the waiting screen. Select **Settings** (`#/settings`) to change the adapter, port or other options.

## Driving it with verify.ts

```sh
bun $V launch out/verify/conn
U=$(jq -r .url out/verify/conn/state.json)
curl -sN --max-time 3 "$U/api/v2/events?topics=status,party"
bun $V bridge out/verify/conn
bun $V shot out/verify/conn party out/verify/conn/evidence/waiting
bun $V bridge out/verify/conn
sleep 4; bun $V doctor out/verify/conn
curl -s -X PUT -H 'Content-Type: application/json' -d '{"pollHz":10}' "$U/settings"
grep pollHz out/verify/conn/data/config.json
bun $V stop out/verify/conn
```

Proof: the stream sends `event: status` and `event: party`; the waiting screen says `Waiting for an emulator` and mGBA `Refused the connection`; doctor returns to `OK`; the saved file holds `"pollHz": 10`. Copy `config.json` into `evidence/` before `stop`, which removes it.

## Gotchas

`/api/v2/events` without `topics` answers `invalid_topics`. A `PUT` without the JSON content type answers 403. The harness pins mGBA, so automatic adapter switching is not driven here.
