---
type: task
blocked_by: [148]
claimed_by: claude-sonnet-5-6
claimed_at: 2026-12-31T08:57:49Z
assets: [../assets/167-radical-red-two-trainer-and-rival-checks-report.md]
---

# Check Radical Red two-trainer and rival battles

## What to build

HITL. Both checks were deferred by the owner in [ticket 148](./148-verify-new-formats-on-real-games.md). On the owner's game, capture a battle against two trainers at once and a battle against the rival, following part 10 of [amendment 143](../assets/143-radical-red-open-questions.md). The rival check covers `rivalNameOffset` and the three rival class IDs, which are inherited from FireRed. Until then a wrong address could show a believable but wrong trainer name.

## Done when

- [x] Both trainer names in a two-trainer battle match the screen.
- [x] The rival's name matches the screen. Checked 2026-12-31: trainer 331, class 81, "Green". A later battle also showed it (trainer 334, class 89). The champion class was not seen.
- [x] A wrong value is fixed in the Radical Red profile. None was wrong.

## Answer

Both checks passed on the owner's Radical Red 4.1 game in mGBA on 2026-12-31, so the profile is unchanged. The two-trainer names and the rival name matched the screen, as the owner confirmed. The champion class was not seen. See the [report](../assets/167-radical-red-two-trainer-and-rival-checks-report.md).
