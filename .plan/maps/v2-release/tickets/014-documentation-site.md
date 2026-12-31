---
type: task
blocked_by: [013]
claimed_by:
claimed_at:
---

# Build the documentation site

## What to build

Starlight in `site/` with every hand-written page, the Mermaid diagrams and hand-drawn style pictures, and examples that are real files. Move `docs/open-enums.md` and `docs/icon-packs.md` in, with the open-enums script and test. Show the app and package versions of the built commit.

Implements: [Documentation site](../../npm-publish/tickets/003-documentation-site.md) (pages 1 to 6 and 9 to 11, diagrams, examples, versions).

## Tests

Examples are type-checked and run in CI against the app with saved game data. The open-enums test passes at its new path.

## Done when

- [ ] The site builds with the nine hand-written pages.
- [ ] No page documents an address outside `/api/v2`, apart from the icon pack page's `/icons`, labelled as not stable.
