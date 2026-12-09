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

## Handoff

Branch `t3/viewer-tailwind-utility-classes`, the `wip:` commit holding this section. Base `b943d4a`.

Done: every component uses utility classes; shared lists in `viewer/src/ui.ts`; `styles.css` is theme, base and four custom variants (`collapsed`, `phone`, `tiny`, `hover`). Test hooks are now `data-*` (`data-card`, `data-battler`, `data-tile`, `data-stats`, `data-ball`, `data-box-grid`, `data-badge-row`, `data-shell`, `data-collapsed`). Biome and `tsc` on `viewer` were clean.

Left, in order:
1. `bun test viewer`: about 20 failures, from tests that match old class names or bare tags such as `<li>`/`<dd>`. `icons.test.tsx` also reads `styles.css` for tint order: assert on the rendered classes instead. Base passed 275.
2. Prove same rendering. In a worktree of `b943d4a` and in this one, copy `assets/123-harness/capture.ts.txt` to `viewer/zz-capture.ts` and `extra.test.tsx.txt` to `viewer/src/zz-extra.test.tsx`, run `CAP=<file> bun test --preload ./viewer/zz-capture.ts viewer` (214 fragments on base). Build both CSS with `Bun.build` plus `bun-plugin-tailwind`. Compare `getComputedStyle` of paired elements in `/usr/lib/electron43/electron` (headless, userData in scratchpad): widths 400, 481, 719, 720, 1100, 1400; expanded and collapsed; forced hover, focus-visible, active. Delete the temporary files.
3. Compiled smoke test, full `bun test`, council audit (round 1 next, none run), report, resolution, timing close, push, PR to `wayfinder/v2-build-master`.

Surface as a ticket: Trainer screen `.badges`/`.badge` rules also styled the Battle screen's badges (24 px top margin, 60 px tiles). Kept as before.

Read first: `viewer/src/ui.ts`, the failing tests.
