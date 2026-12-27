# 129: Give Battle's stage and field badges their own style

## Decisions

| Question | Options | Choice | By |
| --- | --- | --- | --- |
| What size are Battle's badges | Smaller tiles, or content-sized chips | Chips: `px-2 py-1`, footnote type, 8 px radius, no minimum height. They are 26 px high, down from 60 px | Main thread |
| Type size for field badges | Keep 17 px body, or 13 px footnote like the stage badges | 13 px for both, which matches the "Your side" label beside them | Main thread |
| Margin on the badge row | Smaller margin, or none | None. The battler card's gap and the field row's own spacing already separate them | Main thread |
| Where the lists live | `ui.ts`, or beside their one user | `BATTLE_BADGES` and `BATTLE_BADGE` in `BattleScreen.tsx`. `BADGES` and `BADGE` moved unchanged to `TrainerScreen.tsx`, since `ui.ts` holds lists with more than one user | Main thread |
| How tests find the badges | Class strings, or `data-*` | `data-badges` on rows and `data-badge` on chips, then class checks | Main thread |
| Proof the Trainer card is unchanged | Markup tests, or measured styles | Measured in headless Chromium | Main thread |

## Evidence

- The two new tests failed before the change and pass after. `bun test viewer`: 277 pass. `bun run typecheck` and `bun run lint` are clean.
- Base `9ed84ad` against the change in headless Chromium, 390 px and 1280 px: the Trainer screen's 55 elements have identical computed styles and layout rects. Battle badges go from 60 px high with a 24 px row margin to 26 px high with none.
- Screenshots of the new Battle screen at both widths show the chips wrapping without overlap.

## Audit

Council `APPROVE` in round 1: claude 8, gemini 10, gpt 9. No problems raised, none declined.

## Gates

Wayfinder-master child run. The commit gate was skipped as the brief says, CI steps were left to the master, and `map.md` was not edited.

## Noticed, not changed

The "Wild encounter" heading sits flush against its facts. It looked that way before this ticket, and no ticket was opened.
