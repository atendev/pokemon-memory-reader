# Decision report: Fixture capture tool

Ticket 092. Spec §12.4. Built against the fake bridge, then run once against the owner's mGBA 0.10.5 and an Emerald US 1.0 save.

## What shipped

- `bun run fixture:capture <profile-id> <state-slug>` with `--description`, `--anonymize` and a repeatable `--from-dump <domain>=<file>`. Exit 0 written, 1 failed, 2 bad arguments.
- `server/src/fixture/capture.ts`: `captureMemory` reads every region the profile's decoders declare, pointer words included, with the read loop's own `readBatch` and `PointerCache`. It retries up to 5 times when a pointer moves, skips null pointers, never reads ROM, and unions the pieces into non-overlapping regions.
- `server/src/fixture/decode.ts`: replays a fixture through `SliceAdapter` and the real decoders to build the draft golden.
- `server/src/fixture/anonymize.ts`: Gen 3 only.
- `server/src/fixture/dump.ts`: serves flat per-domain dumps for `--from-dump`.
- `server/src/fixture/capture-cli.ts` and `scripts/fixture-capture.ts`: the command. It connects through the app's own selector and config, then runs `identification()` and refuses a ROM that isn't the requested profile.
- Tests: `server/test/fixture/capture.test.ts` (fake bridge), `anonymize.test.ts`, and `server/test/fixtures/replay.test.ts`, which decodes every committed golden against its fixture.
- First real fixtures in `server/test/fixtures/emerald-us-1.0/`: `full-party-status` (six Pokémon, Torchic poisoned) plus `smoke-party` and `smoke-player`.

## Decisions

1. **Connection.** The tool uses the real selector plus the bridge or RetroArch adapter, with endpoints and pin from the app config. The bridge takes one client, so the viewer must be closed while capturing. The tool says so when the bridge reports busy.
2. **Wrong ROM.** `identification()` must return the requested profile, or nothing is written.
3. **Anonymize.** XOR every OT ID with one key (`key | key << 16`). This keeps tid^sid, so shininess survives. The same mask goes over the encrypted block's words, so plaintext and checksum stay valid. OT and player names become `ANON`. Gen 3 only, and `--anonymize` on any other format is a usage error.
4. **Draft golden.** The tool writes `<slug>.expected.draft.json` with `verified: []`, decoded from the fixture after anonymizing. Only the owner promotes it, by renaming and listing the fields they checked. The coverage guard fails on a committed draft.
5. **Emulator.** Install mGBA locally (owner has 0.10.5). mGBA has no script flag, so the bridge script is loaded from Scripting by hand.
6. **`--append` not built.** Owner's call: a follow-up ticket settles the sequence-fixture file format and how a draft is approved. `--append` is rejected as an unknown option.
7. **Profile flag.** The coverage guard rejects a profile that says `fixture: "none"` and has a fixture folder, and `"smoke"` needs `smoke-party` and `smoke-player`. One real fixture could not land alone. Emerald now says `"smoke"` (set in `scripts/generate-profiles/definitions.ts`, profile regenerated), and the two smoke fixtures were captured from the same game state in the same run.

## Owner confirmation

The owner checked all six party slots (species, level, HP and max HP, status, moves) and the player block against the game's screens and replied "all match". `full-party-status` lists the 36 party fields as `verified`. `smoke-party` lists species, level, HP and max HP. `smoke-player` lists name, trainer ID and money.

## Limits

- The real fixtures are not anonymized. They carry trainer name `AAA`, ID 24115 and secret ID 7745. The spec allows it.
- ROM-table fields (species names, move names) decode to null in replay, as 091 noted. Goldens don't name them.
- The smoke goldens were captured minutes after `full-party-status`, so their play time differs (4:18 against 4:13). That is correct for each capture.
- A test that needs Lua 5.3 or 5.4 fails on this machine (Lua 5.5). It failed before this work.

## Audit

Council audit, round 3: Claude 8, Gemini 10, GPT 9, all APPROVE. Earlier rounds found an empty `--from-dump` path, missing anonymize coverage of boxes, enemy party and battle mons, and a profile-id check. All fixed.
