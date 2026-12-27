# Decision report: Release body check rejects a leftover "Not released yet." changelog line

Gate rules used: wayfinder-runner under wayfinder-master (commit without asking, no CI start, no map edit). The repo defines no ticket loop of its own.

## Decisions

| # | Question | Options | Choice | By |
| --- | --- | --- | --- | --- |
| 1 | What counts as the leftover line? | The phrase anywhere; the whole line; a line that starts with it | A line that starts with "Not released yet", after an optional list marker, followed by a period or the end of the line. The committed stubs have a second sentence on the same line, so a whole-line match would miss them. A phrase match would reject notes such as "Boxes are not released yet." | Implementer |
| 2 | A section with both leftovers: how many errors? | Stop at the first; name both | One error that names both, so the owner doesn't find the second one after cutting the tag again. | Implementer |
| 3 | Dry runs | Skip the check; check and warn | Skip, as for "To do.". | Implementer |
| 4 | Changelog headers | Leave; say the rule | Both headers now name the "Not released yet." line too. They sit above the version sections, so the check doesn't read them. | Implementer |
| 5 | The body command tests wrote one output path per kind | Keep; one path per tag | One per tag, so the new cases don't share a file with the "To do." cases. | Implementer |

## Behaviour to know

A line that opens with "Not released yet." fails a tagged release even if real text follows it. The app check still runs late, in the `draft` job of `release.yml`, as it did for "To do.".

## Audit

COUNCIL APPROVE, round 1, auto (full): claude 9, gemini 8, gpt 10.

Gemini raised one minor problem: the brief said six new or changed tests failed before the change. Four of those are new failure tests. The other two are the older "To do." body-command tests, which failed only because the first draft of the new cases shared their output path (decision 5). The checks below are worded to match. No minor problems were declined.

## Checks

- The four new failure tests failed before the check existed. The new prose test passes with or without it.
- `bun test`: 1736 pass, 21 skip, 1 fail. The failure is the known local one (system Lua 5.5, the test wants 5.3 or 5.4).
- `biome check` and typecheck pass.
- A real body run for `v2.0.0-beta.1` and `api-v2.0.0-beta.1` on the committed changelogs exits 1 and names both lines. The same runs with `--dry-run` exit 0.
- No CI run was started here.
