# BizHawk on Linux: amendment for spec §1, §4.1, §4.11 and §4.12

Resolves [Does v2.0 support BizHawk on Linux when the user adds LuaSocket?](../tickets/151-bizhawk-linux-support-statement.md). `spec.md` isn't edited here. Build tickets cite this file as "amendment 151".

Decided in auto mode on 2026-12-30. The main thread asked each question with a recommendation, and a grilling subagent answered in the owner's place.

## 1. Support level

v2.0 supports BizHawk on Linux x64 when LuaSocket for Lua 5.4 is installed on the machine that runs BizHawk. The user installs it. The project doesn't ship it.

- **Why.** The spec's fallback assumed that BizHawk without LuaSocket can't work. [The Linux check](../tickets/146-bizhawk-on-linux-check.md) showed that adding one package is enough. BizHawk already asks Linux users to install Mono and Lua 5.4, and the bridge says what is missing when LuaSocket isn't there.
- **Condition.** The release claims this support only after the owner's smoke test in [BizHawk bridge](../tickets/147-bizhawk-bridge.md) passes on Linux: on the owner's desktop, with LuaSocket installed, BizHawk loads `bizhawk.lua` and the viewer shows a party. A pass on Windows doesn't meet it. Ticket 147's own item doesn't name the OS, so the text ticket in part 7 carries this condition too.
- **If the test fails.** A bridge bug is fixed and tested again. A cause in BizHawk or LuaSocket on Linux reopens this decision. Until the test passes, the README and viewer text in parts 3 and 4 don't land.
- **Excluded.** "Best effort", because it promises less than the check showed. "Unsupported", because it is wrong. Shipping our own `core.so`, because it would have to match each system's C library and Lua build, to save the user one package.

## 2. What was tested

| Setup | Package | State |
| --- | --- | --- |
| Arch, BizHawk 2.11.1 | `lua54-socket` | Socket probe run in a container ([146](./146-bizhawk-probe/README.md)). The built bridge also returned a made-up party in a container, but its report (on ticket 147's branch) doesn't say how LuaSocket was added |
| Arch, BizHawk 2.11.1, nothing installed | `socket/core.so` from that package, copied into BizHawk's `Lua/socket/` | Socket probe run in a container |
| Debian 12 and 13, Ubuntu 24.04 | `lua-socket` | Not run. The package's file list has `socket/core.so` for Lua 5.4 |

Other distributions aren't named. The new text ticket (see part 7) runs the Debian or Ubuntu package with BizHawk before the text names it as tested. If it fails there, that name comes out of the viewer, the README and the console message.

## 3. Viewer

The BizHawk steps on the connection screen (§4.11) start with this step, always shown:

> If BizHawk runs on Linux, first install LuaSocket for Lua 5.4 there: `lua54-socket` on Arch, `lua-socket` on Debian and Ubuntu.

- It doesn't depend on the OS the program runs on, because BizHawk can run on another machine.
- The viewer can't report a missing LuaSocket. Nothing listens on the port, which looks the same as BizHawk not running.

## 4. README

"Supported targets" gains a part called "BizHawk on Linux". It says:

- BizHawk on Linux x64 is supported with LuaSocket for Lua 5.4, installed on the machine that runs BizHawk.
- The package names, and which setups were tested with which BizHawk version (part 2).
- The other way: copy `socket/core.so` from the distribution's own Lua 5.4 package into BizHawk's `Lua/socket/` folder.
- Without LuaSocket, the Lua console prints "PMR bridge stopped: LuaSocket is missing".
- BizHawk's own needs, Mono and Lua 5.4, are in BizHawk's README, with a link.

## 5. Console message

The bridge's message for a missing LuaSocket names `lua-socket` on Debian and Ubuntu next to `lua54-socket` on Arch. The rest stays.

## 6. Spec text this replaces

| Place | Was | Now |
| --- | --- | --- |
| §1, Platforms | "If Linux BizHawk ships no LuaSocket, BizHawk on Linux is unsupported for now (§4.12)." | "BizHawk on Linux x64 is supported when the user installs LuaSocket for Lua 5.4." |
| §4.1, first bullet | `require("socket")` | `require("socket.core")`. A correction, not a choice: BizHawk doesn't ship `socket.lua`, so the old call fails when only `core.so` is added |
| §4.11, BizHawk step | No Linux step | Part 3's step comes first |
| §4.12, LuaSocket row | "The docs say BizHawk on Linux is unsupported for now" | Answered: it ships none, and it works once added. This amendment applies |

## 7. Work this leaves

- A ticket for parts 3 to 5 and the Debian or Ubuntu check, blocked by this ticket and [BizHawk bridge](../tickets/147-bizhawk-bridge.md). It doesn't start until the smoke test in part 1 has passed on Linux.
- A hands-on ticket to run the BizHawk bridge on Windows x64, blocked by [BizHawk bridge](../tickets/147-bizhawk-bridge.md). Windows is a supported platform, and nobody has run the bridge there.
