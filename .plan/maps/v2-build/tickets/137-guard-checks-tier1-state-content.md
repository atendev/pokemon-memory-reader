---
type: task
blocked_by: []
claimed_by: claude-sonnet-runner
claimed_at: 2026-12-30T11:00:57Z
---

# Fail the coverage guard when a tier 1 state doesn't show what it names

## What to build

Surfaced by [Capture tier 1 fixtures](./120-capture-tier1-fixtures-and-lift-supported.md). The guard checks a tier 1 fixture's slug and its `verified` paths, not its content. Emerald's `trainer-battle-turn-1` passed with a one-Pokémon opponent party, although spec §12.7 asks for a partly revealed one. Add content checks for the states whose description the golden can prove, such as a partly revealed party, turn 1, a status condition and non-empty bag pockets.

## Acceptance criteria

- A golden that doesn't show its state fails the guard with the profile and slug.
- The committed fixtures pass.
