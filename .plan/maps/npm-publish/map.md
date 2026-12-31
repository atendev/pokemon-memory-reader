# npm publish

## Destination

`@pokemon-memory-reader/api` is on npm, its gaps are fixed, the code is audited, and full API documentation is live on GitHub Pages.

## Notes

- **Starts after [V2 build](../v2-build/map.md)** finishes Gen 1, Gen 2, Radical Red and BizHawk.
- Planning map. It ends in a build map.
- **Priority order:** API usability, code and API readability, performance, package size.
- **Audit scope:** the package in `api/` and the server code that serves it.
- **First version:** `2.0.0-beta.1`, after the app's own v2 beta is on GitHub.
- **Docs scope:** the package and the app's web addresses.
- **Comments:** they explain why, and public exports are described. A short header at the top of a file says what it contains. No comments that repeat the code, and no magic values or clever shortcuts.
- Skills: `grilling`, `domain-modeling`.

## Decisions so far

- [How are the package gaps fixed?](./tickets/001-package-gaps.md): `/client` gains `getBox(n)`, a named helper per topic, `signal` and an `aborted` error kind, the OBS example pins the exact pre-release, and the beta notes are drafted last.

## Not yet specified

- The app's final `2.0.0` release, after the betas.

## Out of scope

- The web viewer and bridge scripts in the audit.
