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

Branch `t3/viewer-tailwind-utility-classes-2`, the `wip:` commit holding this section. Code is complete at `3161cc7`. Base `b943d4a`.

Done: handed-over utility move; tests moved to `data-*` hooks; restored the deleted `@layer base` (new `styles.test.ts`); fixed button weight, Battle column alignment, empty-pocket margin and notice margins. On final code: `bun test viewer` 275 pass, typecheck and lint clean, smoke passed (`bun run notices` first), computed styles over 60 snapshots, 520,980 element comparisons, 0 differences. Full `bun test`: only the known Lua failure.

Audit round 1 (last round used: 1): claude (haiku) DISAPPROVE 7, gemini APPROVE 8, gpt APPROVE 9. Open:
- gemini minor, claude minor: reduced motion unverified; the harness forces `transition-duration: 0s`. `PartyScreen.tsx:52` uses `motion-safe:` for the old `.hp-fill` transition. Prove with CDP `Emulation.setEmulatedMedia`, both preferences, without the override.
- claude "blocking": it read only about 60% of the diff. Not a defect; give the next claude seat the diff in two parts or by file.

Left, in order: 1. reduced-motion proof. 2. council round 2. 3. decision report, resolution, delete this section, timing close, push, PR to `wayfinder/v2-build-master`.

Harness in `assets/123-harness/`: `capture.sh.txt <scratch> <repo>` (scratch/base is `git archive b943d4a` plus `bun install`), `compare.js.txt` as `<scratch>/cmp/main.js` run by `/usr/lib/electron43/electron cmp --ozone-platform=headless` (env `WIDTHS`, `STATES`; about 15 min full), CSS via `Bun.build` of `viewer/src/index.html` to `<scratch>/{base,new}.css`.

Decision report note: harness found the handed-over work visibly different from base. Surface as a ticket: Trainer `.badges`/`.badge` rules also styled Battle's badges (24 px top margin, 60 px tiles); kept as before.
