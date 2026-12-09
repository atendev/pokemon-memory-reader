---
type: task
blocked_by: [123]
claimed_by: wfm-v2-build-master-1796788057
claimed_at: 2026-12-09T03:47:54Z
---

# Give Battle's stage and field badges their own style

## What to build

Surfaced by [Move viewer components from `styles.css` classes to Tailwind utility classes](./123-viewer-tailwind-utility-classes.md). The Battle screen's stage and field badges share the Trainer card's badge style, so they carry its 24 px top margin and 60 px tiles. The move kept that look. Give Battle's badges their own utility list sized for the Battle screen, and leave the Trainer card's badges as they are.

## Acceptance criteria

- Battle's stage and field badges no longer take the Trainer card's top margin or tile size.
- The Trainer card's badges render the same as before, and the viewer component tests pass.

## Answer

Battle's stage and field badges are content-sized chips with their own lists, `BATTLE_BADGES` and `BATTLE_BADGE` in `BattleScreen.tsx`: no top margin, no minimum height, 13 px type, 26 px high. The Trainer card's lists moved unchanged into `TrainerScreen.tsx`, and its computed styles match the old build. Excluded: any change to the Trainer card or other Battle layout. [Report](../assets/129-battle-badge-style-report.md).

Timing: wall 3m, active 3m, user 0s, wait 8s, blocked 0s | implement 1m, audit 1m (1 round) | tools 45 (3 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 141k | cost $1.20 sonnet-5-5 + $0.00 haiku-5-5
