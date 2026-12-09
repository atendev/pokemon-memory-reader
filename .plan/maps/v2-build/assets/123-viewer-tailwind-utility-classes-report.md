# Decision report: Move viewer components from `styles.css` classes to Tailwind utility classes

Verdict: council APPROVE in round 2. claude (haiku) 8, gemini (gemini-4-neon) 9, gpt (gpt-6.1-sol) 10.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| How far to move | One screen, or every component | Every component. `styles.css` keeps only the `@theme` tokens, four custom variants and the `@layer base` reset | Implementer |
| Where repeated class lists live | Repeat them in each component, or a shared module | `viewer/src/ui.ts` holds lists that more than one component uses | Implementer |
| How tests find elements once class names are gone | Match utility class strings, or add stable hooks | `data-*` attributes. Class strings would tie tests to the styling | Implementer |
| Preflight | Load it, or keep the viewer's own reset | Keep the reset in `@layer base`, as the Tailwind conversion decided. The first utility pass had deleted that layer; it is restored and `styles.test.ts` guards it | Main thread |
| What "renders the same" means | Markup tests and review, or measured styles | Measured. Computed styles and layout rects in headless Chromium, base against new | Main thread |
| Rendering differences the comparison found | Accept, or fix | Fixed: button weight, Battle column alignment, empty-pocket margin, notice margins | Main thread |
| Battle's badges inherited the Trainer card's badge rules (24 px top margin, 60 px tiles) | Fix the look here, or keep it | Kept. This ticket moves styles without changing them. Surfaced as a ticket | Main thread |
| HP bar transition under reduced motion | `motion-safe:` utilities, or add `motion-reduce:transition-none` | `motion-safe:`. Behaviour matches the old `transition: none` | Implementer, proved in this attempt |

## Evidence on the final code

- `bun test viewer`: 275 pass.
- Full `bun test`: 1731 pass, 1 fail. The failure is the known local one (this machine has Lua 5.5).
- `bun run typecheck` and `bun run lint`: clean.
- `bun run notices`, `bun run build:exe`, `bun scripts/smoke.ts out/pokemon-memory-reader <server version>`: smoke passed.
- Style comparison: 60 snapshots (six widths, sidebar expanded and collapsed, five states), 520,980 element comparisons, 0 differences. It forces `transition-duration: 0s`, ignores the colour and style of zero-width borders and absent outlines, and ignores custom properties. It covers only markup the viewer tests render.
- Reduced motion (`123-harness/reduced-motion.js.txt`): with no preference, base and new compute the same transition and start the same 250 ms width animation. With `reduce`, neither animates. Computed `transition-property` reads `none` on base and `all` on new, both at 0 s.
- Old class names: none of the 146 class names from the base stylesheet appears in a `class` or `className` literal in the 35 non-test viewer sources, no class list is built from a dynamic prefix, and `ui.ts` holds none of them. This covers components the comparison does not render.

## Audit

Round 1: claude DISAPPROVE 7, gemini APPROVE 8, gpt APPROVE 9. Open points were the unproved reduced-motion case and a claude seat that read only about 60% of the diff. Round 2 gave every seat the diff in three files, with the reduced-motion proof.

Round 2 minor problems, all from the claude seat:

- Declined: tests assert on `data-*` hooks that exist only for tests. The look is covered by the style comparison, and the hooks survive restyling.
- Declined: computed `transition-property` differs under reduced motion. Nothing animates on either side.
- Rebutted: an untested component could still use a deleted class name. See "Old class names" above.

## Gates

Runner rules applied. The commit gate was skipped as the master instructed (commit every time). CI was not started; the master runs it on the merged batch. Windows and macOS rendering is untested.
