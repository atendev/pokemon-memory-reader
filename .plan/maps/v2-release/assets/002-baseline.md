# Baseline, before the audit changes any code

Recorded 2026-12-31 at commit `0aac34d`, which differs from `wayfinder/v2-build-master` only by the measurement script and its test support.

**Machine.** AMD Ryzen AI 9 465 (20 threads), 30 GiB, Linux 7.3.10-arch1-1, Bun 1.4.2.

## Command

```sh
bun install --frozen-lockfile
bun scripts/baseline.ts
```

It takes about two minutes. It needs Linux (`/proc`), `npm` and no emulator. It rewrites `THIRD-PARTY-NOTICES.txt` and builds the app into `out/baseline/`.

## Numbers

| Measure | Run 1 | Run 2 | Run 3, clean checkout |
| --- | --- | --- | --- |
| Latency p50, 1000 updates | 0.54 ms | 0.54 ms | 0.58 ms |
| Latency p99 | 1.05 ms | 1.07 ms | 0.96 ms |
| Latency max | 33.44 ms | 34.84 ms | 33.73 ms |
| Processor, one core, 30 s | 1.80% | 1.80% | 1.93% |
| Memory resident after 30 s | 71.0 MB | 71.3 MB | 71.1 MB |
| Memory peak | 73.0 MB | 72.4 MB | 73.1 MB |
| Startup, median of 25 | 85.36 ms | 87.60 ms | 87.77 ms |
| Packed package, unpacked | 270286 bytes | 270286 bytes | 270286 bytes |
| Built app | 86279648 bytes | 86279648 bytes | 86279648 bytes |

## How much the numbers move

The same program measured at other times, on the same machine and code, moved more than the three runs above:

| Measure | Range seen |
| --- | --- |
| Latency p99 | 0.96 to 1.15 ms |
| Processor | 1.27% to 1.93% |
| Memory peak | 71.8 to 73.1 MB |
| Startup, median of 25 | 70 to 91 ms |

- Compare peak memory, not resident memory, which read as low as 61.9 MB.
- Startup moves with the state of the machine, by about a quarter. Never judge startup against the table alone.

## Comparing later code with this baseline

Measure both back to back, so the machine is in the same state:

```sh
git worktree add out/before 0aac34d
(cd out/before && bun install --frozen-lockfile && bun scripts/baseline.ts)
bun scripts/baseline.ts
git worktree remove --force out/before
```

For startup, repeat the two measurement lines three times and compare the middle values.

The latency target of the [audit plan](../../npm-publish/tickets/002-audit-plan.md), 99 of 100 updates under 10 ms, is met.

## What each number means

- **Latency** runs from the fake emulator sending changed party data to a client on `/api/v2/events` receiving the `party` event. It includes both loopback hops, so the server's own share is no larger. The client subscribes to `status`, `party`, `player`, `bag` and `battle` during a wild battle. `boxes` is left out (spec §8.9).
- **Processor and memory** are read from `/proc` while one client streams a game that isn't changing.
- **Startup** runs from starting the process to `/api/v2/status` reporting the game.
- **Sizes** are `npm pack`'s unpacked size for `api/`, and the size of the executable built for this machine.
