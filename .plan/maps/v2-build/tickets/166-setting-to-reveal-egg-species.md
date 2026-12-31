---
type: task
blocked_by: [148]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-31T03:20:20Z
---

# A setting to show what is inside an egg

## What to build

Asked for by the owner while verifying Crystal: an egg shows as an egg, with a viewer setting (off by default) that shows the species inside.

## Done when

- [x] With the setting off, nothing on screen names or pictures the species of an egg.
- [x] With it on, the egg card also shows the species.
- [x] Tests pass in CI.

## Answer

The viewer has a "Show the species inside an egg" toggle on the Settings screen, off by default and saved in the browser. With it on, the egg card and the battle screen's opponent tile show the species under "Egg". With it off, the card's ability, the art tile's type tint and the opponent tile's species name, which all gave the species away, are hidden.

Excluded: species art for eggs, a setting in the program's config, and a URL override. "Tests pass in CI" is not yet checked: this child ran the tests locally only. [Report](../assets/166-setting-to-reveal-egg-species-report.md).
