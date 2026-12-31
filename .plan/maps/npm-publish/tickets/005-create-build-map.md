---
type: task
blocked_by: [001, 002, 003, 004]
claimed_by: claude-sonnet-5-6
claimed_at: 2026-12-31T11:38:28Z
---

# Create the build map

## Question

Create the build map from the answers above, as `.plan/README.md` says.

## Done when

- [x] The owner approved the ticket list.
- [x] The build map exists.

## Answer

The build map is [V2 release](../../v2-release/map.md), with 19 tickets from `RELEASING.md` to the `2.0.0` release. The owner approved the list on 2026-12-31. There was no leftover fog. `openapi.json` is built before the audit's later steps so the audit and the size limit cover it.

Excluded: a `main`-based branch for build tickets, and building `openapi.json` with the site. [Report](../assets/005-create-build-map-report.md).
