# npm publish

## Destination

`@pokemon-memory-reader/api` is on npm, its gaps are fixed, the code is audited, and full API documentation is live on GitHub Pages.

## Notes

- **Starts after [V2 build](../v2-build/map.md)** finishes Gen 1, Gen 2, Radical Red and BizHawk.
- Planning map. It ends in a build map.
- **Priority order:** API usability, code and API readability, performance, package size.
- **Audit scope:** all server code, `internal/` and the package in `api/`, checked for bugs and security as well as the four goals.
- **First version:** `2.0.0-beta.1`, after the app's own v2 beta is on GitHub.
- **Docs scope:** the package and the app's web addresses.
- **Comments:** they explain why, and public exports are described. A short header at the top of a file says what it contains. No comments that repeat the code, and no magic values or clever shortcuts.
- Skills: `grilling`, `domain-modeling`.

## Decisions so far

- [How are the package gaps fixed?](./tickets/001-package-gaps.md): `/client` gains `getBox(n)`, a named helper per topic, `signal` and an `aborted` error kind, the OBS example pins the exact pre-release, and the beta notes are drafted last.
- [How is the code audited, and when is it done?](./tickets/002-audit-plan.md): all server code, `internal/` and `api/`, with a bug and security review, then usability, trim, readability, speed and size, and one final `council-audit`. Names and web addresses may break until the npm beta.
- [What is on the documentation site, and what builds it?](./tickets/003-documentation-site.md): a Starlight site in `site/` with 11 pages, references generated from a new `openapi.json` and TypeDoc, examples run in CI, published at each app or package release.
- [What is the release order?](./tickets/004-release-order.md): app beta after the bug and security review, npm beta with the docs site after the full audit, a 2-week release candidate, and `main` moves only at the final `2.0.0`.
- [Create the build map](./tickets/005-create-build-map.md): the work moves to [V2 release](../v2-release/map.md), 19 build tickets.

## Not yet specified

## Out of scope

- The web viewer and bridge scripts in the audit.
