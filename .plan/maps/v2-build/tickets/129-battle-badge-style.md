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
