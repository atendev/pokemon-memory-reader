# Decision report: `api/CHANGELOG.md` stub for the API package release

Gate rules used: wayfinder-runner under wayfinder-master (commit without asking, no CI start, no map edit). The repo defines no ticket loop of its own.

## Decisions

| # | Question | Options | Choice | By |
| --- | --- | --- | --- | --- |
| 1 | The ticket asks for a `2.0.0-beta.1` stub, but `api/package.json` is at `2.0.0-alpha.0`. How does a package-version test pass? | Bump the package to beta.1; add an alpha.0 section beside the beta.1 stub; test beta.1 only | Add both sections. Amendment 024 item 2 puts the version bump with the beta.1 cut, which this ticket is not. Testing beta.1 only would miss the second acceptance criterion. | Implementer |
| 2 | What does the alpha.0 section say? | Notes; a one-line statement | "Development version. It has not been released." | Implementer |
| 3 | Where does the test go? | New file; `scripts/release-api-workflow.test.ts` | The existing file. It runs the real body command without `--dry-run`, as a tag push does, for the package version and beta.1. The existing body helper moved up so both tests use it. | Implementer |
| 4 | Ship the changelog in the npm tarball? | Add to `files`; leave out | Left out. The ticket doesn't ask for it, and the release body is built from the repo file. | Implementer |

## Consequence of decision 1

An `api-v2.0.0-alpha.0` tag on an allowed branch would now get past the body step, where before it failed there. Publishing it still takes someone pushing that tag, and it would go to the `next` dist-tag.

## Audit

COUNCIL APPROVE, round 1, auto (full): claude 8, gemini 9, gpt 9. The first dispatch of the gemini and gpt seats was cut off by an accidental Stop before either replied; both were restarted with the same brief as a retry.

Declined minor problem (claude seat): the check only needs a non-empty section, so a tag cut before the "To do." lines are filled would publish placeholder notes. The ticket asks for a stub, and the app's `CHANGELOG.md` works the same way. Surfaced as a follow-up ticket.

## Checks

- The new test failed before the file existed (`api/CHANGELOG.md has no section for 2.0.0-alpha.0`).
- `biome ci` and typecheck pass.
- `bun test`: 1716 pass, 21 skip, 1 fail. The failure is the known local one (system Lua 5.5, the test wants 5.3 or 5.4).
- A real body run for `api-v2.0.0-beta.1` exits 0.
- No CI run was started here.
