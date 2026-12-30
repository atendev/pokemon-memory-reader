---
type: task
blocked_by: []
claimed_by: claude-sonnet-runner
assets: [assets/137-guard-checks-tier1-state-content-report.md]
claimed_at: 2026-12-30T11:00:57Z
---

# Fail the coverage guard when a tier 1 state doesn't show what it names

## What to build

Surfaced by [Capture tier 1 fixtures](./120-capture-tier1-fixtures-and-lift-supported.md). The guard checks a tier 1 fixture's slug and its `verified` paths, not its content. Emerald's `trainer-battle-turn-1` passed with a one-Pokémon opponent party, although spec §12.7 asks for a partly revealed one. Add content checks for the states whose description the golden can prove, such as a partly revealed party, turn 1, a status condition and non-empty bag pockets.

## Acceptance criteria

- A golden that doesn't show its state fails the guard with the profile and slug.
- The committed fixtures pass.

## Answer

Each tier 1 state in `server/test/fixtures/coverage.ts` that a golden can prove now has a `shows` check, and the guard fails with the profile and slug when no frame passes it. `player-data` has none, since its verified list already covers it. Gen 3 battles need turn 1, and other formats may hold a null turn until their counters are proven. A golden with no `resources` object is now reported as unreadable. Council, round 2 of 5: Claude 9 and Gemini 10 (GPT skipped). [Report](../assets/137-guard-checks-tier1-state-content-report.md).
