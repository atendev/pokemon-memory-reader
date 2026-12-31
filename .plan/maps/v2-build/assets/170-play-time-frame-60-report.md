# Don't drop `player` when the play time frame counter reads 60: decisions

| Question | Options | Choice | Who |
|---|---|---|---|
| What does a counter of 60 report? | 59; 60 (widens the API schema to 0-60); carry into the next second | 59, so the API stays unchanged. It is off by one frame. | runner (auto mode) |
| Which games get the fix? | Gen 3 and CFRU only; Gen 1, 2 and 3 | All three: each decoder had the same check. | runner (auto mode) |
| Values above 60? | accept; fail | Still fail `player`. | runner (auto mode) |
| Radical Red `boxes-filled` golden | leave failing; add the decoded `player` | Added. Nothing new is listed as `verified`. The approve tool is meant for the owner; it was not run. | runner (auto mode) |

The premise that the games pass through 60 while rolling over is read from how their timers count up; it was not reproduced in an emulator here.

## Audit

Council round 1: approved. Claude (opus) 8, Gemini (gemini-4-neon) 8. GPT was skipped: Copilot credits were low (17 left).

- Fixed: the Gen 3 decoder comment and a test label still said "above 59".
- "Tests pass in CI" was unproven at audit time; see the ticket for the run.

No minor problems declined.
