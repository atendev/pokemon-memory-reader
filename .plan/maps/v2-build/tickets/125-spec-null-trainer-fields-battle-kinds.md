---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796782451
claimed_at: 2026-12-09T02:33:05Z
---

# Add e-Reader, Trainer Hill and secret base battles to spec §7.8's null trainer fields

## What to build

Surfaced by [Fix spec §7.8 prize money text for two-opponent battles](./100-spec-prize-money-two-opponent-text.md). Spec §7.8 in `../v2-rebuild/spec.md` nulls the trainer table fields only for link, Tower and Frontier battles. The code from [Gen 3 trainers and prize money](./069-gen3-trainers-and-prize-money.md) also nulls them for e-Reader, Trainer Hill and secret base battles. Correct the spec text, and any `api/` description that repeats the short list.

## Acceptance criteria

- Spec §7.8 lists every battle kind the code nulls the trainer fields for.
- No code behavior changes.

## Answer

Spec §7.8 now lists every battle kind the code nulls the trainer table fields for: link (including recorded link and Tower link multi), Battle Tower, e-Reader, the Frontier's Dome, Palace, Arena, Factory, Pike and Pyramid, Emerald's Trainer Hill, FireRed and LeafGreen's Trainer Tower, and secret base. The `Trainer` TSDoc in `api/src/types.ts` and two server comments match. No code behavior changed.

FireRed and LeafGreen reuse bits 16 to 18 for wild and Pokedude battles. Those have no trainers, so the spec does not list them.

Report: [decision report](../assets/125-spec-null-trainer-fields-battle-kinds-report.md)

Timing: wall 5m, active 4m, user 0s, wait 20s, blocked 0s | setup 2m, implement 43s, audit 1m (2 rounds) | tools 52 (15 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 128k | cost $1.05 sonnet-5-5 + $0.03 haiku-5-5
