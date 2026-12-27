---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796782451
claimed_at: 2026-12-09T02:14:27Z
---

# Fix spec §7.8 prize money text for two-opponent battles

## What to build

[Gen 3 trainers and prize money](./069-gen3-trainers-and-prize-money.md) found that pokeemerald's `GetTrainerMoneyToGive` doubles prize money only for a double battle against one trainer. A two-opponent battle pays each trainer its own undoubled amount. Spec §7.8 in `../v2-rebuild/spec.md` and the text of ticket 069 say to double whenever `BATTLE_TYPE_DOUBLE` is set. Correct §7.8 to match, and check any other spec line or `.describe()` text that repeats the old rule. The code already follows the game.

## Acceptance criteria

- Spec §7.8 states the single-trainer double rule and the undoubled two-opponent rule.
- No other spec or `api/` description repeats the old rule.
- No code changes unless a description string in `api/` needs the text.

## Answer

Spec §7.8 now doubles Gen 3 and CFRU prize money only in a double battle against one trainer. A two-opponent battle is also a double battle, but each trainer gets its own undoubled amount. pokeemerald `GetTrainerMoneyToGive` and CFRU `CalcPrizeiMoneyForTrainer` both follow that rule. No other spec line or `api/` description repeats the old one, and no code changed. The old wording stays in the historical records (v2-rebuild ticket 012 and the build text of ticket 069).

Council: APPROVE in round 1, Claude 9, Gemini 10, GPT 9. Report: [100 report](../assets/100-spec-prize-money-two-opponent-text-report.md).

Timing: wall 4m, active 4m, user 0s, wait 26s, blocked 0s | implement 1m, audit 3m (1 round) | tools 40 (1 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 127k | cost $1.05 sonnet-5-5 + $0.00 haiku-5-5
