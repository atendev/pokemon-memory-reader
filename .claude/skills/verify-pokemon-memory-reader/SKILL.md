---

name: verify-pokemon-memory-reader
description: Drive Pokemon Memory Reader the way a user does (web viewer and HTTP API, fed by an emulator bridge) with a fake bridge serving real RAM fixtures, and capture proof. Use to verify any change to the server, decoders, API or viewer without an emulator.
---

# Verify Pokemon Memory Reader

`verify.ts` runs the real program from this checkout, connects it to a fake mGBA bridge that serves a committed RAM fixture, and drives it over HTTP and in headless Chromium. No emulator, ROM or screen is needed.

Run every command from the repo root. `<run>` is `out/verify/<name>`; `out/` is git-ignored.

```sh
V=.claude/skills/verify-pokemon-memory-reader/verify.ts
```

## Launch

```sh
bun install --frozen-lockfile
bun $V launch out/verify/party
```

Ready is the line `READY http://127.0.0.1:<port>`, printed once `/api/v2/status` says `"state":"game"`. To pick other RAM, pass a fixture path without its extension:

```sh
bun $V launch out/verify/battle server/test/fixtures/emerald-us-1.0/wild-battle-turn-1
```

Each run dir gets its own ports and data folder, so instances run side by side. The program is pinned to mGBA on private ports, so a running emulator is never touched.

To drive a built program instead of the source, run `bun run build:exe`, then `export PMR_EXECUTABLE=out/pokemon-memory-reader` before `launch`.

## Doctor

```sh
bun $V doctor out/verify/party
```

Read-only. Prints URL, fixture, version and status, and ends with `OK`. Run it first when anything looks off.

## Drive

```sh
bun $V check out/verify/party            # API against the fixture's approved golden
bun $V shot out/verify/party party out/verify/party/evidence/party
bun $V bridge out/verify/party           # disconnect the fake emulator; run again to reconnect
curl -s "$(jq -r .url out/verify/party/state.json)/api/v2/party"
```

`shot <run> <screen> <out> [css-selector]` opens `#/<screen>` (`party`, `battle`, `boxes`, `trainer`, `settings`, `about`), clicks the selector if given, and writes `<out>.png` and `<out>.txt`. Read the PNG; the text alone misses layout faults. Chromium comes from Playwright's cache or `PATH`; set `BUN_CHROME_PATH` to use another.

Feature steps are in [features/README.md](features/README.md).

## Evidence

Put proof in `<run>/evidence/`. `check` writes each API body there by default. A proof is the `check` output, the screenshots, and `<run>/program.log` and `program.err.log`. For a state change, capture before and after.

Rules:

- Go through the HTTP API and the viewer, not decoder functions.
- A fixture's golden changes only after the owner checks the game. Never run `fixture:approve` or edit a `.expected.json`.
- Never put ROM bytes in the harness or the evidence. The fake ROM is a header and zeros.

## Cleanup

```sh
bun $V stop out/verify/party
```

Signals the one process that run started and removes its `data/` and `state.json`. Evidence and logs stay.

## What this cannot prove

- The Lua bridge scripts inside mGBA or BizHawk. `LUA_BIN=lua5.4 bun test server/test/bridge` runs the Lua code against stubs, not inside an emulator.
- RetroArch. `bun test server/test/retroarch` uses a fake.
- Anything read from ROM: the fake ROM is zeros past the header.
- Games other than Emerald US 1.0. The harness has a header for that one only.
- Live timing: memory that changes while being read. A fixture is one frozen moment.
- The released support flags. The harness sets `PMR_ASSUME_SUPPORTED=gen3`.
