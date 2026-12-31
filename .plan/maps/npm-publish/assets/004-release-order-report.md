# Release order: decision report

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| When does `main` move to v2? | only at the final release; before the app beta | final release | user, as recommended |
| When is the app beta, against the audit? | right away; after the bug and security review; after the whole audit | after the review | user, as recommended |
| When does the docs site go live? | app beta; npm beta; `2.0.0` | npm beta | user, as recommended |
| What comes before `2.0.0`? | a 2-week release candidate; straight from a beta | candidate | user, as recommended |
| Serious bug during the 2 weeks? | restart the 2 weeks; keep the end date | restart | user, as recommended |

The runner added that a candidate and its fixes cover the app and package together.

## Audit

Council, one seat (claude, `claude-opus-5-6`). Gemini was skipped because its weekly quota was used up, GPT because 17 Copilot credits remained.

- Round 1: disapproved, 7. All four problems fixed: No-Intro terms check before the candidate (blocking), pinned actions check before the npm beta, dist-tag and failed-checklist rules, and the npm setup wizard.
- Round 2: approved, 9, no problems.

No problems declined. No gates skipped.
