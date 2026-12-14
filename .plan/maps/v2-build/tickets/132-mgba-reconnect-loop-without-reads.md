---
type: task
blocked_by: []
---

# The mGBA connection drops and reconnects about every two seconds

## What to build

Found during the trainer battle capture on [Capture tier 1 fixtures](./120-capture-tier1-fixtures-and-lift-supported.md), with Emerald US 1.0 loaded in mGBA and `bridges/mgba.lua` running. The server logs `the live adapter disconnected`, then hello, live and `game message` again. A settled connection lasts about 1.9 s.

Observed on 2026-12-13, all against the same mGBA session:

| Gen 3 `supported` | Disconnects |
| --- | --- |
| false (as shipped) | 12 in about 20 s, in three runs |
| false (as shipped) | none in about 17 s, in one run |
| true (`PMR_ASSUME_SUPPORTED=gen3`, `/api/v2/battle` polled) | none in about 17 s, in one run |

The guess is that a connection with no memory reads gets closed. It is not confirmed, and the clean run with the flag off does not fit it. Which side closes is also unknown: `bridges/src/core.lua` logs `serving session ended` or `bridge error:` to the mGBA scripting console.

Find the cause and fix it. Every format ships `supported: false`, so a user of the current build can hit this.

## Acceptance criteria

- The report names which side closes the connection and why.
- With every format unsupported, the adapter stays live against real mGBA for 60 s with no disconnect.
- A test pins the cause.

## Answer

mGBA closes the connection. In mGBA 0.10.5 a script socket's `close()` keeps the descriptor number, and Lua's garbage collector closes that number again later, when a newer connection may own it. Each drop leaves another stale socket, so the loop feeds itself. The missing-reads guess was wrong: the dropped connections were serving reads. `bridges/src/mgba-shim.lua` now frees the socket object right after `close()`, so the second close happens before the number is reused. Real mGBA with every format unsupported went from 10 disconnects in 25 s to none in 75 s, and a stub with 0.10.5's socket lifetime pins the cause. Users must reload `mgba.lua` in mGBA. [Report](../assets/132-mgba-reconnect-loop-report.md).
