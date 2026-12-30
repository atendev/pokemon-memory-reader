---
type: task
blocked_by: [139]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:43:37Z
---

# Gen 2: identify the game and read the party

## What to build

Gen 2 profiles for Gold, Silver and Crystal (US), reference data, identification and the party decoder, per spec §5 and §6. Reuse what Gen 1 set up. Test against synthetic buffers. Real captures come in [Verify against real games](./148-verify-new-formats-on-real-games.md).

## Done when

- [ ] The generator writes the Gen 2 profiles from the pinned pret commits.
- [ ] A synthetic Gen 2 game identifies, and `/api/v2/party` returns it.
- [ ] Tests pass in CI.

## Handoff

Branch `t3/gen2-identify-game-party`, this `wip:` commit (base 29883af).

**Done.** Profiles for Gold, Silver, Crystal 1.0 and 1.1 from pinned pret commits, `gen2-en.json` and its generator, Gen 2 party decoder (shared GB parts in `server/src/format/gb/mon.ts`), registry, reference and status wiring, tests in `server/test/gen2/`. Both generators were run. `biome ci` and typecheck pass. `bun test`: 1935 pass, 2 fail, both seen before this ticket (local Lua 5.5 bridge test, flaky pollHz, ticket 150).

**Left, in order.** 1) A unit test for `scripts/generate-reference/gen2-build.ts`, like `gb-build.test.ts`. 2) `deslop` on the diff, base 29883af. 3) Council, round 1 (none run yet). 4) Report at `assets/141-gen2-identify-and-party-report.md`. 5) Add `## Answer`, remove this section, commit, push, return DONE. `map.md` stays untouched. Note for [148](./148-verify-new-formats-on-real-games.md): header checksums are unchecked on real ROMs.

**Decisions** (auto mode, implementer; no user questions).
- Header checksums are public values, not read from a ROM: Gold 0x682D and Crystal 1.0 0x129F (Data Crystal), Crystal 1.1 0x18D2 (GBAtemp header dump thread). The header checksum computed from pret's `rgbfix` flags matches Data Crystal for Gold (0x4B) and Crystal 1.0 (0x27).
- Silver ships with no `identify.header`, since no public source gives its global checksum. It identifies by hash only, so a hashless emulator needs a manual pick. `header` is now optional in `GbProfileDefinition`.
- Crystal ships as two profiles (1.0 and 1.1). 1.1 is the primary revision (spec §12.6).
- Gen 2 type, gender ratio and dex come from reference data. Items are keyed gold, silver, crystal; landmarks crystal only.
- Item names `TERU-SAMA` and `?` become null. Landmark 0, 0x7E and 0x7F give a null name.
- `met` and `ot.gender` are Crystal only, and null when both caught bytes are 0. Caught level is reported as stored.
- Gen 2 support flag stays false until real captures.

**Read first.** `server/src/format/gen2/mon.ts`, `scripts/generate-reference/gen2-build.ts`, amendment 016 §2.
