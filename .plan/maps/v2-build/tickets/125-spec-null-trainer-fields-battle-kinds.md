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
