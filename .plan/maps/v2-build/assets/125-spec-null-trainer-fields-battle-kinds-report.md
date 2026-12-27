# Decision report: spec §7.8 null trainer fields

Audit: APPROVE at round 2. claude 8, gemini 10, gpt 9. No minor problems declined.

Gates: this was a task ticket, so there was no grilling. The runner's confirmation gates were skipped under auto mode, and the wayfinder-master brief set the commit gate to commit every time.

## Decisions

### Which kinds does §7.8 list?

- Options: add only the three the ticket names; or list every kind `TABLELESS_TYPES` covers.
- Choice: every kind, because the acceptance criterion asks for it: link (with recorded link and Tower link multi), Battle Tower, e-Reader, Dome, Palace, Arena, Factory, Pike, Pyramid, Trainer Hill, Trainer Tower and secret base.
- Made by: implementer.

### Does FireRed and LeafGreen's Trainer Tower belong on the list?

- Options: leave it out, since the ticket does not name it; or name it.
- Choice: name it. Bit 19 is `BATTLE_TYPE_FACTORY` in pokeemerald and `BATTLE_TYPE_TRAINER_TOWER` in pokefirered, and the code applies one mask to every Gen 3 profile.
- Made by: implementer.

### Do FireRed's other reused bits (16 to 18) belong on the list?

- Raised by: claude seat, round 1, as blocking (DISAPPROVE 6).
- Choice: no. Pokedude, scripted wild and FireRed legendary battles never set `BATTLE_TYPE_TRAINER` (pokefirered `battle_setup.c` lines 314 and 355, `battle_controller_pokedude.c`), so `trainers` is empty and there is no field to null.
- Made by: implementer rebuttal, accepted by the claude seat in round 2.

### Does "secret base" hold for Ruby and Sapphire, which have no secret base flag?

- Choice: yes, with no extra spec text. pokeruby uses trainer ID `SECRET_BASE_OPPONENT` (0x400), past every profile's trainer count (694, 743, 855), so the trainers table gives no entry and the fields stay null.
- Made by: implementer.

### Which other text repeats the short list?

- `api/src/types.ts` `Trainer` TSDoc: corrected.
- `server/src/resource/battle-tracker.ts` `tableDerived` comment: now points at §7.8 instead of keeping a second list.
- `server/src/format/gen3/battle.ts` mask comment: already complete; added the Trainer Tower note.
- `api/src/schemas.ts`: lists no battle kinds, so unchanged.
- No `api/CHANGELOG.md` entry, since only a doc comment changed.

## Checks

`bun run typecheck` passed, `bunx biome check .` was clean, and `bun test` gave 1716 pass and 1 fail (the known system Lua 5.5 failure). Comments and spec text only, so no behavior changed.
