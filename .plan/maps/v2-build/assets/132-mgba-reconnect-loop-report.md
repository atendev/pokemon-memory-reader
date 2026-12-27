# Decision report: The mGBA connection drops and reconnects about every two seconds

Ticket: [132](../tickets/132-mgba-reconnect-loop-without-reads.md). This was a task ticket, so there was no grilling.

## Cause

The mGBA side closes the connection, through a bug in mGBA 0.10.5.

`_mScriptSocketClose` in mGBA's `src/script/socket.c` closes the descriptor but keeps its number. The same function runs again when Lua's garbage collector frees the socket object. By then the system has often given that number to the next accepted connection, so the collector closes the live one. The bridge's next read fails with EBADF, so it drops the client. That dropped client is another stale object, so the loop feeds itself. The collector's own pace sets the two-second period. mGBA's master branch fixes this by resetting the number.

A trace of mGBA 0.10.5 with Emerald US 1.0 and every format unsupported shows it:

```
38.309 accept fd=81
39.760 close  fd=81 ok     from mScriptObjectFree, the collector freeing the previous connection
39.761 read   fd=81 EBADF
39.761 close  fd=81 EBADF  the bridge drops its client
40.293 accept fd=81        and so on
```

The ticket's guess was that a connection with no reads gets closed. That is wrong. The mGBA console shows every dropped connection serving reads. The loop needs one earlier connection that already closed, which can explain the clean runs in the ticket's table. Those runs were not repeated.

## Fix

`conn:close()` in `bridges/src/mgba-shim.lua` now closes, drops its reference and runs a full collection. The second close then happens at once, while the number is still free. The path for a failed `listen()` had the same flaw and got the same fix.

| Question | Options | Choice |
| --- | --- | --- |
| How to stop the second close? | Collect right after `close()`, or skip `close()` and let the collector do the only close | Collect after `close()`. Skipping it means removing mGBA's private `_onframecb` hook by hand. |
| Where to collect? | In `close()`, or before the next accept | In `close()`, which leaves the shortest gap. |

## Checks

- Real mGBA 0.10.5, every format unsupported, with earlier clients connected and gone first: 10 disconnects in 25 s before the fix, none in 75 s after it. A second 75 s run on the final script also had none.
- The new test in `server/test/bridge/mgba-build.test.ts` runs the generated script against a stub with 0.10.5's socket lifetime. It asserts that each new connection reuses the old number and stays open, and that a rebind after a failed `listen()` survives. It fails without the fix and passes with it on Lua 5.4 and 5.5.
- `biome ci` and the type check are clean. `bun test` with Lua 5.4: 1840 pass, 21 skip, 0 fail.
- One full run out of six failed `a 503 before a game loads` in `server/test/api/tracer.test.ts`. It passed 40 of 40 runs alone and the four full runs after that. The test uses the TypeScript fake bridge and never loads the Lua script, so this change did not cause it. Its cause is unknown.

## Known limits

- Between the two closes, less than 1 ms in the trace, another mGBA thread could open a descriptor with that number. The script can't close that gap.
- A full collection runs in the frame callback on each disconnect. The trace puts close and collection together at about 1 ms or less.
- mGBA keeps running the script it loaded. Users must reload `mgba.lua` to get the fix.

## Audit

Council, auto mode (two-seat). The gpt seat was skipped, because Copilot had 18 credits left.

- Round 1: claude 8, gemini 8, both APPROVE. Gemini found the failed `listen()` path and that the stub never proved the number was reused. Both are fixed.
- Round 2: claude 6, DISAPPROVE, because the brief left out the 75 s result. gemini 9, APPROVE, no problems.
- Round 3: claude 7, DISAPPROVE, with minor problems only.
- Round 4: claude 8, APPROVE.

Declined minor problems:

- claude: the test proves the cause only as the stub models it. Declined: CI has no emulator, and the real mGBA runs cover that.
- claude: `receive` and `send` raise after `close()`. Rebutted: the core clears its reference before closing and never calls either afterwards.
- claude: the failed `listen()` path also runs a full collection. Declined: it runs at most once every 2 s, with no client connected.
- claude: the server log has no timestamps and does not name the unsupported formats. Declined: the run was bounded by `timeout 75`, and `PMR_ASSUME_SUPPORTED` was unset.

## Follow-up

[The mGBA bridge misses a client's clean close](../tickets/133-mgba-bridge-misses-clean-close.md) came out of the same trace.
