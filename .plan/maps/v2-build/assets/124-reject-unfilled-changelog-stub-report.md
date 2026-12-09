# Decision report: Release body check rejects an unfilled "To do" changelog stub

Gate rules used: wayfinder-runner under wayfinder-master (commit without asking, no CI start, no map edit). The repo defines no ticket loop of its own.

## Decisions

| # | Question | Options | Choice | By |
| --- | --- | --- | --- | --- |
| 1 | Where does the check go? | `buildBody`; a new step in each workflow | `buildBody`. Both workflows already run it, and it already knows the kind and the dry-run flag. | Implementer |
| 2 | What is a "To do." line? | Substring anywhere; the whole line | The whole line is "To do", any case, optional period and list marker. A substring match would reject real notes such as "Nothing left to do." | Implementer |
| 3 | What does a dry run put in the body? | Placeholder; the stub section | The stub section, as before. | Implementer |
| 4 | Older tests ran the real body command on the committed stubs. What replaces them? | Assert the committed stubs fail; test with fixture changelogs | Fixture changelogs for the failure, a dry run on the committed files, and `changelogSection` for "the section exists". Asserting that the committed stubs fail would break when someone fills them in. | Implementer |
| 5 | Update the changelog headers? | Leave; say the rule | Both headers now say a "To do." line fails the release. | Implementer |

## Behaviour to know

The app check runs in the `draft` job of `release.yml`, after build and smoke, so a tag with an unfilled section fails late. No draft release is created. The API check runs before the publish job, so nothing reaches npm.

## Audit

COUNCIL APPROVE, round 2, auto (full): claude 8, gemini 10, gpt 10.

Round 1: claude 8, gemini 8, gpt 9. Gemini found that the new body-command tests shared one output path and depended on run order. Fixed.

Declined minor problems (both claude seat):

1. The API workflow test no longer runs the real command on the committed changelog. A real run of the beta.1 stub must now fail, and the body-command tests cover both kinds. The seat accepted this in round 2.
2. The "writes no body" assertion does not check the dry-run output path. A dry run is meant to write a body, since the workflow uploads it.

## Checks

- The three new failure tests failed before the check existed.
- `biome check` and typecheck pass.
- `bun test`: 1722 pass, 21 skip, 1 fail. The failure is the known local one (system Lua 5.5, the test wants 5.3 or 5.4).
- A real body run for `v2.0.0-beta.1` and for `api-v2.0.0-beta.1` exits 1 with the new message.
- No CI run was started here.
