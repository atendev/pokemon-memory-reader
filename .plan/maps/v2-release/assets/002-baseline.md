# Baseline, before the audit changes any code

Recorded 2026-12-31 at commit `2e33a96`, which differs from `wayfinder/v2-build-master` only by the measurement script and its test support.

**Machine.** AMD Ryzen AI 9 465 (20 threads), 30 GiB, Linux 7.3.10-arch1-1, Bun 1.4.2.

## Command

```sh
bun install --frozen-lockfile
bun scripts/baseline.ts
```

It takes about two minutes. It needs Linux (`/proc`), `npm` and no emulator.

## Numbers

| Measure | Run 1 | Run 2 |
| --- | --- | --- |
| Latency p50, 1000 updates | 0.43 ms | 0.45 ms |
| Latency p99 | 1.01 ms | 1.15 ms |
| Latency max | 32.58 ms | 33.16 ms |
| Processor, one core, 30 s | 1.47% | 1.50% |
| Memory resident after 30 s | 70.6 MB | 70.8 MB |
| Memory peak | 72.3 MB | 72.7 MB |
| Startup, median of 25 | 90.05 ms | 87.72 ms |
| Packed package, unpacked | 270286 bytes | 270286 bytes |
| Built app | 86279648 bytes | 86279648 bytes |

Compare peak memory rather than resident memory: an earlier pair of runs at the same code read 61.9 and 71.0 MB resident, with peaks of 72.5 and 72.3 MB. Processor use moved between 1.47% and 1.67% across four runs.

The latency target of the [audit plan](../../npm-publish/tickets/002-audit-plan.md), 99 of 100 updates under 10 ms, is met.

## What each number means

- **Latency** runs from the fake emulator sending changed party data to a client on `/api/v2/events` receiving the `party` event. It includes both loopback hops, so the server's own share is no larger. The client subscribes to `status`, `party`, `player`, `bag` and `battle` during a wild battle. `boxes` is left out (spec §8.9).
- **Processor and memory** are read from `/proc` while one client streams a game that isn't changing.
- **Startup** runs from starting the process to `/api/v2/status` reporting the game.
- **Sizes** are `npm pack`'s unpacked size for `api/`, and the size of the executable built for this machine.
