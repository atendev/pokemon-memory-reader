---
type: task
blocked_by: []
---

# The mGBA bridge misses a client's clean close

## What to build

Found while tracing [The mGBA connection drops and reconnects about every two seconds](./132-mgba-reconnect-loop-without-reads.md) on mGBA 0.10.5. When a client closed its connection, the bridge kept the dead connection in its one client slot. The next client to connect was refused as busy. Only then did the bridge drop the dead one, so the client after that got in.

The trace shows it: connection 81 is accepted and its client leaves. Nothing closes 81 until connection 92 arrives 0.45 s later. Then the bridge closes 92 and 81 in the same frame.

The likely cause is in mGBA's `_mScriptSocketRecv`. When the peer has closed, `read` returns 0 and leaves `errno` alone, but mGBA still reports `errno`. A leftover `EAGAIN` from an earlier call then looks like "no data yet". This is read from the source and not confirmed.

The effect is small, because the program retries after a refusal. A user who restarts the program can see one busy refusal first.

## Acceptance criteria

- The report confirms or corrects the cause.
- Against real mGBA, a client that connects after another one closed cleanly is accepted on its first try.
- A test pins the cause.

## Answer

The suspected cause is confirmed on real mGBA 0.10.5: at end of stream mGBA reports a leftover `errno`, often the `EAGAIN` from `accept()`, so a closed client looked idle. The shim now asks `hasdata()` first and treats readable with no data as closed. A second cause sat behind it: the core judged a newcomer before reading the held client, so a close and connect in one frame still got `busy`. Two real mGBA runs accepted 9 of 9 clients in a row. Users must reload `mgba.lua` in mGBA. [Report](../assets/133-mgba-clean-close-report.md).
