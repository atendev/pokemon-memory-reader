# BizHawk bridge stays busy after the app is force-closed: decisions

Ticket: [BizHawk bridge stays busy after the app is force-closed](../tickets/164-bizhawk-bridge-busy-after-force-close.md).

## Windows result

Run on 2026-12-30 (UTC) in the owner's `AltServer-Windows` VM with their OK, headless and muted: Windows 11 x64, BizHawk 2.11.1, mGBA core, the owner's Emerald (US) ROM. The app was built from commit 4f57c13 and rewrote the bridge script itself.

| Step | Outcome | Evidence |
| --- | --- | --- |
| Force-close the app, start it again | Pass | `state=disconnected problem=busy` at 10:23:07, 09 and 11, then `state=game problem=` from 10:23:13 (VM clock). The Lua Console printed "dropped a program that stopped answering", so Windows still never reported the close. |
| Live app, second program connects, BizHawk running | Pass | The second program got `busy` twice, and the app stayed on `state=game`. |
| The same with BizHawk paused (pause icon on screen) | Pass | Second program got `busy`, app `state=game stalled=False`. |
| Force-close and restart while paused | Pass | The new app logged `game message` for Emerald, with BizHawk still paused. |

While the old client is still held, the restarted app logs "adapter is live" then "the live adapter disconnected" about ten times. This is cosmetic. The app counts a bridge as live at its hello, before the `busy` error arrives, and that code is unchanged here.

Not checked on Windows: closing the app's window or Ctrl+C, and the mGBA bridge. The VM is powered off with the new app in `C:\pmr`, and the snapshot `before-bizhawk-check` is kept.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| How does the bridge spot a dead client? | Ask the operating system (unproven on Windows), or time out silence | Time out silence. It works however Windows reports the dead connection. | Agent, auto mode |
| How does a live, idle app stay heard? | A new frame kind, or an empty `READ` | An empty `READ` every 2 s. The protocol number stays 1. | Agent, auto mode |
| When is a silent client dropped? | After 10 s on its own, or only when a newcomer connects | Only when a newcomer connects, so a lone app is never dropped. | Agent, auto mode |
| Which bridges? | BizHawk only, or the shared core | The shared core, so mGBA too. | Agent |

The spec is changed to match: §4.8 and §4.10. §4.8 said there is no ping message.

A restarted app can show "The bridge is in use" for up to about 10 s before it connects.

## Audit

Council round 1: APPROVE. claude `claude-opus-5-6`, 8. Gemini skipped (5-hour quota 1% left). GPT skipped (17 Copilot credits left). Three minor problems, all fixed: the spec did not say a `protocol_mismatch` connection can lose its place, no test covered a paused script, and §4.10 did not match the empty-read rule. None declined.
