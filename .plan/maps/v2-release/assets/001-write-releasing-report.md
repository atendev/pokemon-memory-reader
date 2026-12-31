# Write `RELEASING.md`: decision report

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Is owner-only work listed beyond the decision's marks? | only the decision's marks; every owner step | every owner step, including draft deletion, later tags and the relinking rerun | runner, after the audit |
| Which emulators get the bridge smoke check? | mGBA and BizHawk; RetroArch too | mGBA and BizHawk, the two that have bridge scripts (spec §4.9) | runner |
| What does the smoke check consist of? | not defined in the spec | load the release's script, load a game, see the party in the viewer | runner |
| Include local check commands? | workflows only; also a pre-tag check | a "Check before you tag" section | runner |

## Checks

- `bun run lint` and `bun run typecheck` pass.
- `bun test`: 2177 pass, 21 skip, 1 fail. The failure is `server/test/bridge/core.test.ts`, which needs Lua 5.3 or 5.4. This machine has 5.5.
- `notices --check`, `coverage --check` and `lgpl-sources check` pass.
- `check-release-ref.ts` rejects today's versions because this branch is ahead of origin, and rejects the stub changelog. Both are expected.
- Not run: `lgpl-sources check --online`, `check-icon-map`, `open-enums.ts baseline`.

## Audit

Council, one seat (claude, `claude-opus-5-6`). Gemini was skipped because its weekly quota was used up, GPT because 17 Copilot credits remained.

- Round 1: disapproved, 7. One blocking problem (draft deletion and the next tag not marked **Owner**) and four minor ones. All fixed.
- Round 2: approved, 9, no problems.

No problems declined. No gates skipped.
