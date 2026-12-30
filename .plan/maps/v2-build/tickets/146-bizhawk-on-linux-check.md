---
type: task
blocked_by: []
assets: [../assets/146-bizhawk-probe/README.md, ../assets/146-bizhawk-on-linux-check-report.md]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T13:27:01Z
---

# Can BizHawk on Linux talk to the app?

## What to build

Run BizHawk on Linux and find out whether a Lua script can open a socket (it ships `socket/core.dll` for Windows only, see [Lua runtimes](./003-emulator-lua-runtimes.md)) and whether it keeps running while paused. The owner prefers Linux. A Windows virtual machine is the fallback, and the owner is willing to set one up.

## Done when

- [x] A small script either exchanges data with a test server or fails with the recorded error.
- [x] Pause behaviour is recorded.
- [x] The answer names Linux or Windows for the next ticket. Ask the owner before installing system packages.

## Answer

Use **Linux** for [BizHawk bridge](./147-bizhawk-bridge.md) (decided in auto mode). No Windows virtual machine is needed. BizHawk 2.11.1 on Linux talks to a TCP client, but only once LuaSocket is added, because it doesn't ship it.

**Sockets.**

- As downloaded, `require("socket.core")` fails with `module 'socket.core' not found`. The release holds only `Lua/socket/core.dll`, which is for Windows.
- With the distribution's LuaSocket for Lua 5.4 installed (`lua54-socket` on Arch), it loads from `/usr/lib/lua/5.4`. A script listened on `127.0.0.1:7427` and answered a test client.
- With only that package's `socket/core.so` copied into `BizHawk/Lua/socket/`, and nothing installed, it worked the same way.

**Pause.**

- A script that loops on `emu.yield()` keeps answering while the emulator is paused. The frame count stays still and replies took under 35 ms.
- A script that loops on `emu.frameadvance()` stops answering while paused: no reply in 2 s.
- So the bridge loops on `emu.yield()`, and the fallback for that question in spec §4.12 isn't needed.

**For the bridge ticket.**

- Call `require("socket.core")`, not `require("socket")`. `socket.lua` isn't shipped, so the second fails when only `core.so` is added. By the source tree it also isn't shipped on Windows (not run here).
- Create the server with `socket.tcp4()`. With `socket.tcp()`, `setoption("reuseaddr", true)` before `bind` fails with `setsockopt failed`.
- The owner's smoke test needs Mono and LuaSocket on their machine (`sudo pacman -S mono lua54-socket`). Ask before installing. Nothing was installed for this check.

**Not checked.** The owner's real desktop, pausing with the hotkey or menus (the probe called `client.pause()`), a Lua 5.3 fallback, other distributions, and GBA cores.

**Left open.** Spec §4.12 says BizHawk on Linux is documented as unsupported if it ships no LuaSocket. It ships none, yet adding one works, so what the docs say is a new question.

**Excluded.** A Windows virtual machine, because Linux works and the owner prefers it. BizHawk's `comm.socketServer*` API wasn't tried: it only connects out, and the spec has the bridge listen.

How it was tested: [probe](../assets/146-bizhawk-probe/README.md).
