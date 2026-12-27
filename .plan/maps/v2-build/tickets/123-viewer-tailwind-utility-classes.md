---
type: task
blocked_by: []
claimed_by: wfm-v2-build-master-1796784101
---

# Move viewer components from `styles.css` classes to Tailwind utility classes

## What to build

Surfaced by [Convert the viewer to Tailwind](./121-convert-viewer-to-tailwind.md). The conversion kept the viewer's rules in `@layer components` in `styles.css` so the look did not change. Utility classes already work in the compiled executable. Optional: move component styles into utility classes in the components, one screen at a time, and delete the rules each move makes unused.

## Acceptance criteria

- Each moved component renders the same as before, and the viewer component tests pass.
- `styles.css` loses the rules the move made unused, and no rule is left that nothing uses.
- The compiled executable smoke test passes.

## Answer

Every viewer component now styles itself with Tailwind utility classes, with shared lists in `viewer/src/ui.ts`. `styles.css` keeps only the `@theme` tokens, four custom variants and the `@layer base` reset (preflight stays off). Tests find elements by `data-*` attributes.

A computed-style comparison against the base commit found 0 differences in 520,980 element comparisons. The HP bar behaves the same under both motion preferences. Viewer tests (275), typecheck, lint and the compiled executable smoke test pass. CI and Windows/macOS are untested.

Excluded: no visual changes. Battle's stage and field badges still carry the Trainer card's 24 px top margin and 60 px tiles, as before.

[Report](../assets/123-viewer-tailwind-utility-classes-report.md).

Timing: wall 1h01m, active 59m, user 0s, wait 1m, blocked 0s | implement 54m, audit 5m (2 rounds) | tools 147 (7 subagent) | limits 0, compactions 0, handoffs 2 | ctx peak 158k | cost $4.53 sonnet-5-5 + $0.03 haiku-5-5
