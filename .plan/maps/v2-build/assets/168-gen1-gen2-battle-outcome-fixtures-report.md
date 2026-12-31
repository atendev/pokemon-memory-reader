# Ticket 168: Gen 1 and Gen 2 battle outcomes

Red (US 1.0) and Crystal (US 1.1) in mGBA on copies of the owner's saves, 2026-12-31. The owner played each battle and approved the recording. The mapping is in [the decision](./168-gen1-gen2-outcomes.md).

| Battle | Red: stored value, app | Crystal: stored value, app |
| --- | --- | --- |
| Wild knockout | 0, won | 0, won |
| Wild run | 2, unknown | 2, ran |
| Wild catch | 2, unknown | 0 at 2 HP or more, unknown |
| Trainer win | 0, won | 0, won |
| Loss (wild) | 1, lost | 1, lost |
| Gen 1 end marker | 0xFF, lost | none |

## Limits

- On Red the lost battle's flag went straight from 1 to `0xFF`. `proves-battle-result-lost` therefore takes the end-marker path, like `proves-gen1-end-marker`. The stored 1 agrees with the mapping, but only a unit test runs Red `1 → lost` through the result decoder.
- `drew` needs a link battle and has no fixture.
- A lost trainer battle was not recorded.
- `proves-battle-result-won-trainer` is an extra slug beside the matrix.

## Audit

`council-audit` APPROVE in round 1. Claude (claude-opus-5-6) 8. Gemini skipped: weekly quota used up. GPT skipped: 17 Copilot credits left.

One minor problem, the Red loss above, is recorded here and needs no code change.
