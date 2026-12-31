# Decision report: How is the code audited, and when is it done?

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Model for this chat | stay on Sonnet; switch to Opus | stay | user |
| Server code in scope | read path; web routes only; all server code | all server code | user |
| Skills and order | measure, fix, two finder reviews, council; without `improve-codebase-architecture`; council only | first | user |
| Usability check | fresh agent builds four overlays; user reads names | fresh agent, user approves names | user |
| Readability check | strict review and comment rules; plus 1,000-line limit | no line limit | user |
| Speed check | script, under 10 ms; script, no target; by hand | under 10 ms for 99 in 100 | user |
| Package size | shrink, then cap growth at 10%; fixed limit | cap growth | user |
| Breaking changes before npm beta | all; package only; until 2.0.0 | all | user |
| Done | checks, findings handled, council; repeat review | first | user |
| What "trimmed" covers | remove unused code; also shrink runtime; package only | remove unused code, cap app size | user |
| Running cost | record processor, memory, startup; timing only | record | user |
| Bugs and security | review all server code; skip | review | user |
| Place of baseline, bug review and trim | none offered | baseline first, bug review second, trim before readability | agent |

## Audit

Council approved in round 1 of 5. One seat: `claude-opus-5-6`, score 8. Skipped: Gemini (weekly quota used up) and GPT (17 Copilot credits left).

Four minor problems, all fixed: the size measure was not named, the bug review named no method, a declined finding was unclear, and the agent's own ordering choices were not marked. None declined.
