# BizHawk bridge stays busy after the app is force-closed: decisions

Ticket: [BizHawk bridge stays busy after the app is force-closed](../tickets/164-bizhawk-bridge-busy-after-force-close.md).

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
