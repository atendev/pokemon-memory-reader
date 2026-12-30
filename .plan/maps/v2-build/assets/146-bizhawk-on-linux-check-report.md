# Decisions: Can BizHawk on Linux talk to the app?

Auto mode. Made by the runner unless noted.

| Question | Options | Choice |
|---|---|---|
| How to run BizHawk without installing on the owner's machine | install on the host; Docker container with a virtual screen | container, Arch to match the owner |
| Which ROM, without a real game | ask the owner; generate a tiny loop ROM | generated, never committed |
| Which platform for the BizHawk bridge | Linux; Windows virtual machine | Linux, with LuaSocket added by the user |
| Whether the docs call BizHawk on Linux supported | decide here; new ticket | new grilling ticket, since it changes a spec fallback |

## Audit

Council, round 1: APPROVE. `claude` (claude-opus-5-6) 8 out of 10, no blocking problem. `gemini` (gemini-4-neon) skipped: out of quota on both tries. `gpt` skipped: Copilot credits 17, at or under the limit of 20.

Both minor problems from `claude` were fixed: the `socket.tcp()` failure is now in the probe and its output, and the probe's README now names both cuts from the output. None declined.
