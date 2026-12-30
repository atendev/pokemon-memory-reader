# Don't report a bridge as live before its busy error arrives: decisions

Ticket: [Don't report a bridge as live before its busy error arrives](../tickets/165-bridge-live-before-busy-error.md).

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| What counts as an answer? | The game message or `busy`, or a fixed delay after the hello | The message. The bridge sends one of them right after every hello, so no delay is needed. | Agent, auto mode |
| What if a hello gets no answer? | Stay "connecting" for good, or keep the 3 s timer running | Keep the timer, so it reports `unknown_bridge` and a late answer clears it. | Agent, auto mode |
| Should a wrong bridge or protocol mismatch wait too? | Wait, or report at the hello | Report at the hello. Neither can go live. | Agent, auto mode |

## Checks

All tests pass locally with Lua 5.4, the version CI uses: 2102 pass, 21 skipped. Typecheck and lint are clean. Under the machine's default Lua 5.5 one test fails because it requires 5.3 or 5.4. Not run against a real emulator.

## Audit

Council round 1: APPROVE. claude `claude-opus-5-6`, 8. Gemini skipped (5-hour quota 1% left). GPT skipped (17 Copilot credits left). One minor problem, declined here: CI had not run on the commit at audit time. Pushing the branch starts it, and checking it falls to the master.
