# Create the build map: decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Leftover fog | none on the map | nothing to move | agent |
| Map name | `v2-release` | `v2-release` | agent |
| Where is `openapi.json` built? | before the audit's later steps; with the site | before, so the audit and size limit cover it | agent, approved with the list |
| Base branch for build tickets | `main`; `wayfinder/v2-build-master` | the master branch, `main` moves only in the last ticket | follows the release order |
| Ticket list | approve; change | approve, 19 tickets | user |

Audit: council round 2 APPROVE, claude-opus-5-6 9/10. Skipped: gemini (weekly quota used up), gpt (Copilot credits low).

- Round 1, blocking, fixed: the package gaps and `openapi.json` tickets could land before the app beta. They now wait for it.
- Round 1, minor, fixed: the final release ticket missed the owner's Windows and bridge checks.

No problems declined. No gates skipped.
