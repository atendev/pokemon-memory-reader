---
type: task
blocked_by: [005]
claimed_by:
claimed_at:
---

# Serve `openapi.json`

## What to build

Build `/api/v2/openapi.json` from the Zod schemas, with a `.describe()` on every field giving its range and which generations fill it, and a snapshot test that fails on a non-additive change. It comes before the audit's later steps so the audit covers it and the size limit includes the descriptions.

Implements: [Documentation site](../../npm-publish/tickets/003-documentation-site.md) (Generated from code); spec §2 and §7.1.

## Tests

`tdd`. The served document validates as OpenAPI, every field has a description, and the snapshot test fails on a removed field.

## Done when

- [ ] The address is served and listed in the route table.
- [ ] No field is missing a description.
