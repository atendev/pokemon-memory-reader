# Decision report: The mGBA bridge misses a client's clean close

Ticket: [133](../tickets/133-mgba-bridge-misses-clean-close.md). This was a task ticket, so there was no grilling.

## Cause

The suspected cause is confirmed. When a peer has closed, mGBA 0.10.5's `_mScriptSocketRecv` reads 0 bytes and then reports whatever `errno` an earlier call left. `accept()` runs first in every frame and leaves `EAGAIN`, so the shim read a closed connection as idle every time.

A probe in real mGBA showed `hasdata()` true while `receive` returned `temporary failure` with no data. The old client was only dropped after the refused newcomer's cleanup left a different `errno`. Unchanged, every second client got `busy`.

The fix for this exposed a second, smaller cause. The core accepted new connections before it read the held one, so a close and a connect in the same frame still got `busy`.

## Decisions

All by the main thread.

| Question | Options | Choice |
| --- | --- | --- |
| How to tell a closed peer from an idle one? | Ask `hasdata()` (`select`) first, or try to clear `errno` | `hasdata()`. Readable with no data means closed. Lua has no reliable way to clear `errno`. |
| How to handle a close and connect in one frame? | Serve the held client before judging a newcomer, reorder `step()`, or leave it | Serve before judging. Reordering would delay every newcomer's hello by a frame. Leaving it fails the acceptance criterion. |
| How to pin the cause in CI? | Make the reconnect stub model the leftover `errno`, or add a second stub | Changed the existing stub. It reported `disconnected` on end of stream, which is why CI missed this. |

## Checks

- Real mGBA 0.10.5, 9 clients in a row with 500 ms or 0 ms between them: every second one was `busy` before. After the shim fix alone, only 0 ms cases failed. With both fixes, two runs of 9 of 9 accepted.
- Real mGBA, one client with idle gaps and 201 reads: 201 replies, never dropped.
- Both new test cases failed before their fix.
- `bun test` with Lua 5.4: 1841 pass, 21 skip, 0 fail. `biome ci` and the type check are clean.

## Known limits

Users must reload `mgba.lua` in mGBA to get the fix.

## Audit

Council, single mode (claude, opus). The gemini seat was skipped (weekly quota used up) and so was the gpt seat (17 Copilot credits). Round 1: 8, APPROVE.

Declined minor problems:

- The held client can be served twice in a step when a newcomer arrives. Harmless, and it keeps one code path for reading a client.
- If `serve_client` threw inside `accept_all`, the new connection would not be closed. The busy path already has the same gap, and it needs an unexpected error first.
- A spurious `select` wakeup would drop a live client. This is not expected on a local TCP socket, the 201-read run saw none, and the program reconnects.
