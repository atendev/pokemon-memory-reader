---
type: task
blocked_by: [139]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:43:37Z
---

# Gen 1: player, bag, boxes and battle

## What to build

The other Gen 1 resources, with boxes read from SRAM, per spec §6.4, §6.5 and §7. Shapes come from [player and bag](./017-player-and-bag-shapes.md). Test against synthetic buffers. Real captures come in [Verify against real games](./148-verify-new-formats-on-real-games.md).

## Done when

- [ ] `player`, `bag`, `boxes` and `battle` decode from synthetic Gen 1 data.
- [ ] Each resource passes its schema, and unsupported values give the spec's reason code.
- [ ] Tests pass in CI.

## Handoff

Branch `t3/gen1-player-bag-boxes-battle`, this `wip:` commit. The session file `no-publish` is already touched.

Done: generators (`bun run generate:profiles` / `generate:reference`, both rerun) give Gen 1 addresses, item names, town-map names and per-art-version map sections. Gen 1 `player`, `bag`, `box`, `battle` decoders, registry binding, optional SRAM box regions in the read loop. `bun install` done, format clean.

Left, in order:
1. Fix typecheck errors in tests: `mapSection` in `test/api/tracer.test.ts:165`; `storage` possibly undefined in `test/gen3/box.test.ts:72`; `unreadable` missing in `test/loop/boxes-rate.test.ts:25`. Rerun typecheck (may show more).
2. Write tests in `server/test/gen1/` (extend `encode.ts` and `tracer.test.ts`): each resource passes its schema, reason codes, SRAM missing, stale battle, end marker. Add a gb-build test for item names and town map.
3. `bun run lint`, `bun test` (Lua 5.5 bridge test and a `pollHz` test fail locally on the base commit too).
4. `deslop`, council-audit, decision report `../assets/140-gen1-player-bag-boxes-battle-report.md`, `## Answer`, commit, push, return DONE.

Decisions (auto mode):
- Box slots decoded by position (spec §6.5); a species with no dex number is empty.
- Bag stops at `wNumBagItems` (list leaves stale pairs); count above 20 fails.
- Outcomes are `unknown`, turn null, modes [] until fixtures. 0xFF gives `ended`.
- Trainer: id `wTrainerNo`, classId `wTrainerClass`, name from `wTrainerName`; className, prizeMoney, items null.
- Trainer party: `ot` null, nickname only on the field (game writes none), active HP/status overlaid. Wild mon built from battle struct.
- Toxic from `wXBattleStatus3` bit 0. No player battler for battle types 1, 2, 4.

To surface as a grilling ticket: spec §6.5 ignores the box count, but Gen 1 leaves withdrawn mons in place (`remove_mon.asm`), so boxes show ghosts; before the first box change SRAM is uninitialised (bit 7 of `wCurrentBoxNum`).

Files to read first: `server/src/format/gen1/`, `server/test/gen1/`.
