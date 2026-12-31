# Don't drop `player` when play time seconds or minutes read 60: decisions

| Question | Options | Choice | Who |
|---|---|---|---|
| What do seconds or minutes of 60 report? | 59; 60 (widens the API schema to 0-60); carry into the next unit | 59, as ticket 170 did for frames. It is off by at most one second or one minute for that read. | runner (auto mode) |
| Which games get the fix? | Gen 3 and CFRU only; Gen 1, 2 and 3 | All three: each decoder had the same check. | runner (auto mode) |
| Values above 60? | accept; fail | Still fail `player`. | runner (auto mode) |

That the timers pass through 60 is read from how they count up. No capture has shown it for seconds or minutes.

## Audit

Council round 1: approved, no problems. Claude (claude-opus-5-6) 9, Gemini (gemini-4-neon) 10. GPT was skipped: Copilot credits were low (17 left).

"Tests pass in CI" was unproven at audit time; see the PR's checks. Locally, lint and typecheck pass and 2154 tests pass. The one failure is the Lua version test, because this machine has Lua 5.5.
