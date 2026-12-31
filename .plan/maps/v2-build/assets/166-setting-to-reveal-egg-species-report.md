# Decision report: A setting to show what is inside an egg

All decisions were made by the agent in auto mode. The ticket is a build task, so there was no grilling.

| Question | Options | Choice |
|---|---|---|
| Where is the setting kept? | browser `localStorage`; program config | `localStorage`, as the ticket says "viewer setting". The toggle is a "Display" card on the Settings screen and applies at once. |
| What names the species when on? | a second line under "Egg"; replace "Egg"; also show art | A second line, on the card (party and box detail) and the battle screen's opponent tile. Art stays the egg tile and box grid slots stay "Egg". |
| What else leaked the species with it off? | hide; leave | Hidden: the ability on the card, the type tint on the art tile, and the species name on the opponent tile. |
| HP and level on an egg | hide; leave | Left. They name and picture no species. |
| URL override for OBS sources, like `showUnrevealed` | add; skip | Skipped. Not asked for. An OBS browser source keeps the default (off). |

## Audit

Council, round 1: APPROVE. Claude (claude-opus-5-6) 8, Gemini (gemini-4-neon) 9. GPT seat skipped: 17 Copilot credits left.

Declined minor problem: no CI run shows "Tests pass in CI" yet (claude). This child thread runs no CI.

## Checks

- `bun test`: 2143 pass, 21 skip, 1 fail. The failure is `server/test/bridge/core.test.ts`, which wants Lua 5.3 or 5.4 and this machine has 5.5.
- `bun run typecheck` and `bun run lint` pass.
- Screenshots were taken from a static render with test data, not from the running program.
