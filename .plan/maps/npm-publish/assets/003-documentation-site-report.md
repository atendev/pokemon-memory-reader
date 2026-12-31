# Decision report: What is on the documentation site, and what builds it?

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Model for this chat | stay on Sonnet; switch to Opus | stay | user |
| Readers and addresses | overlay makers, `/api/v2` and setup; plus viewer addresses; no setup page | overlay makers, `/api/v2` and setup | user |
| Web address reference | from `openapi.json`; by hand | from `openapi.json` | user |
| Package reference | TypeDoc; by hand | TypeDoc | user |
| Tool | Starlight; VitePress; Docusaurus | Starlight | user |
| When to publish | at each release; each merge to `main`; by hand | at each release | user |
| Page list | 11 pages; without icon packs; plus contributor pages | 11 pages | user |
| Diagrams | Mermaid; plus a few hand-drawn; all hand-drawn | Mermaid plus a few hand-drawn | user |
| Examples | run in CI; type-check only; unchecked | run in CI | user |
| Old versions | latest only; per major later; per release | per major later | user |
| Which tags | app and package; package only | both | user |
| Beta tags after 2.0.0 | do not publish; publish | do not publish | user |
| Manual run | picked branch or tag; always `main` | picked branch or tag | user |
| Site folder, pull request build, first go-live in ticket 004 | - | as stated | agent, user agreed |
| App side publishes when the GitHub release is published, not on the tag push | tag push; published release | published release | agent, after audit |
| Package side is called by `release-api.yml` after the npm publish | tag push; after publish | after publish | agent, after audit |
| Whose `2.0.0` ends beta publishing, and the version label | app; package | app, label shows both | agent, after audit |
| Icon pack page and `/icons` | trim; label not stable | label not stable | agent, after audit |

## Audit

Council approved in round 2 of 5. One seat: `claude-opus-5-6`, score 9. Skipped: Gemini (weekly quota used up) and GPT (17 Copilot credits left).

Round 1 found one blocking problem (a pushed app tag only creates a draft release, so docs could go live for a version nobody can download) and four minor ones. All were fixed except one part of a minor one, declined below.

Declined: a package tag may build the web address reference from a commit with app changes not yet released. The user chose that both kinds of release publish.
