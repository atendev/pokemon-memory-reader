# Run the BizHawk bridge on Windows x64: results

Run on 2026-12-30 for [Run the BizHawk bridge on Windows x64](../tickets/160-bizhawk-bridge-windows-check.md).

## Setup

- The owner's existing VirtualBox VM `AltServer-Windows`, Windows 11 x64, run with no window. The owner chose it and asked the agent to do the setup. A VM snapshot `before-bizhawk-check` was taken first.
- App: `bun scripts/build-exe.ts --target bun-windows-x64-baseline`, from commit aa44ccb (the Windows build reports `2.0.0-alpha.0`).
- BizHawk 2.11.1 (`BizHawk-2.11.1-win-x64.zip`, SHA-256 `dd7cbd5e205b09c5bce6afabc4f8aa525acc0bbeb9753b198a8db3fe6a5e5717`), mGBA core.
- The owner's own Emerald (US) ROM and a copy of their save, kept on their machine and in the VM. Neither is committed.
- BizHawk needs the Visual C++ 2015-2022 x64 runtime. BizHawk's prerequisite installer finished without installing it in this VM, so Microsoft's `vc_redist.x64.exe` was run too.

## Results

| Result | Outcome | Evidence |
| --- | --- | --- |
| The viewer shows a party | Pass | Party screen showed Torchic Lv 10 (22/30 HP) and Wurmple Lv 3. Sidebar: `Connected · BizHawk · Pokémon Emerald (US 1.0)`, with no manual game pick. |
| The app gets answers while BizHawk is paused | Pass | BizHawk was paused with the Pause key, then the app was started. `/api/v2/status` gave `state: game`, `stalled: false`, `problem: null`, and `/api/v2/party` gave both Pokémon. The same frozen frame and pause icon were on screen before and after. |
| BizHawk version | 2.11.1 | `status.adapter.bridge.emulator.version` |

Both ways of loading the script worked: **Tools > Lua Console**, then open the script (not tried on Linux), and `--lua=<path>`.

`status.rom` gave `sha1: f3ae088181bf583e55daf962a92bb46f4f1d07b7` and `game.signature: match`.

## Problem found: the bridge stays busy after the app is force-closed

- **What happens.** Close the app with `Stop-Process` while it is connected, then start it again. The new app gets `problem: "busy"` and the viewer says "The bridge is in use". It stays that way, paused or not, for as long as the script runs (watched for about 3 minutes).
- **What was measured.** After the app was gone, `netstat` showed only the bridge's listening socket. A temporary log line in a copy of `bizhawk.lua` showed that `receive` on the old connection still returned `timeout` with no data, never `closed`. So the bridge keeps its old client and refuses new ones.
- **Workaround.** Reload the script or restart BizHawk. Restarting BizHawk was tried.
- **Not checked.** Closing the app's window or pressing Ctrl+C, the same steps on Linux, and the mGBA bridge on Windows.

It doesn't change any of the three results. It needs its own build ticket.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Where to run it | A Windows PC, the existing VM, later | The existing VM. The owner has no Windows PC and no longer uses AltServer. | Owner |
| Which game | A made-up ROM, the owner's Emerald | The owner's Emerald and a copy of their save | Agent |
| Fix the busy bridge here? | Fix it, or a new ticket | A new ticket. This ticket records a check. | Agent |
| Keep the VM's new state? | Restore the snapshot, or keep it | Kept, so the fix can be tested there. The VM is powered off. | Agent |

## Audit

Pending.
