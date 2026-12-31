# Decision report: How are the package gaps fixed?

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Model for this chat | stay on Sonnet; switch to Opus | stay | user |
| Fetching one box | `getBox(n)`; `get("boxes/0")` | `getBox(n)` | user |
| Named helpers | add four; keep two | add four | user |
| Cancel and time limit | `signal`; plus `timeoutMs`; plus default limit | `signal` | user |
| OBS example version | exact beta; `@next` | exact beta | user |
| Beta release notes | agent drafts; user writes | agent drafts, user approves | user |
| Cancelled request | kind `aborted`; keep `network` | `aborted` | user |
| Signal on `subscribe` | no; yes | no | user |
| Missing box | fill `code`; check `httpStatus` | fill `code` | user |

The stale comment in `schemas.ts` is fixed with no question.

## Audit

Council approved in round 1 of 5. One seat: `claude-opus-5-6`, score 8. Skipped: Gemini (weekly quota used up) and GPT (17 Copilot credits left).

Two minor problems, both fixed: the stale comment also sits in `types.ts`, and the README's `/client` description must list the new names. None declined.
