# Verify the new formats against real games: report

## ROM revisions used (SHA-1, mGBA 0.11, owner's ROMs)

| Profile | SHA-1 | Captures |
| --- | --- | --- |
| red-us-1.0 | ea9bcae617fdf159b045185467ae58b2e4a48b9a | 8 tier 1, `box-switch-unsaved` |
| crystal-us-1.1 | f2f52230b536214ef7c9924f483392993e226cfb | 8 tier 1, `box-switch-unsaved` |
| radical-red-4.1 | 964f951a0fdaf209e4ea1344883ef0d557bb3a80 | 8 tier 1, `proves-cfru-box-leveling` |

Smoke checks confirmed by the owner: Blue, Yellow, Gold, Silver.

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Silver had no header block | add, leave | added (`0x0DAE`, read from the ROM) | agent |
| Saved boxes read `0xFF` through mGBA's `sram` domain | read a save state, write the RAM gate | read `saveStateBuffer(2)`; no writes to the game | agent |
| Approval refused Radical Red `moves` and `slots` | change the matrix, narrow at approval | narrow to the fields a fixture holds (`narrowToFixture`) | agent |
| Radical Red box capture | temporary user profile (amendment 143 part 10), built-in flag | built-in `features.boxes: true`, because the capture tool reads built-in profiles only. Committed with the approve fix, before the box capture was approved | agent |
| Egg printout showed the species | decoder, script | script only; `isEgg` was already true | agent |
| Two-trainer battle not captured | ship and check later, capture now, unsupported until done | ship, check later | owner |
| Rival battle check | matched, skipped, wrong | skipped | owner |

## Box checks (amendment 152 §6)

| Check | Result |
| --- | --- |
| Box after a withdrawal | Red: `boxes-filled` holds species 178, 165 and 36 in box 1; in `box-switch-unsaved` 178 is in the party and box 1 holds 165 and 36. Crystal: Sentret is boxed in `player-data` and back in the party in `boxes-filled` |
| New game before the first box change or save | `new-game-empty-party` decodes every box as readable and empty for Red and Crystal. The owner verified party and player there, not boxes |
| Title screen | Agent's dry run with no save: boxes empty, names read as `U+FFFD` |

## Seen in the fixtures

- Radical Red `boxes-filled` has no `player`: the capture read the play time frame counter as 60, and the decoder refuses anything over 59. Later captures read normally. A follow-up ticket covers it.
- `battle.turn` is `null` in the Gen 2 goldens. Spec §7.8 gives `null` wherever no turn counter address is verified.

## Not checked

- Battle against two trainers (amendment 143 check 2): not captured. The owner deferred it to a follow-up ticket and kept `cfru` supported.
- Rival battle (`rivalNameOffset` and the three rival class IDs, inherited from FireRed): the owner skipped it. Deferred to the same follow-up ticket.
- Crystal 1.0 header checksum: no ROM.
- mGBA 0.10 and BizHawk cartridge RAM reads.
- Title screen: checked by the agent with no save file, not with one. Boxes read empty; names read as `U+FFFD`.

## Audit

`council-audit` APPROVE in round 2. Claude (claude-opus-5-6) 8, Gemini (gemini-4-neon) 9. GPT skipped: 17 Copilot credits left.

Fixed: the box checks are now recorded, an empty narrowed field no longer counts as verified, and the missing Radical Red `player` is explained. The owner settled the two deferrals above. Rebutted: the Gen 2 `null` turn (spec §7.8).

Declined: checking the Game Boy cartridge RAM read on mGBA 0.10, because no 0.10 install was available. It stays under Not checked.

## Surfaced tickets

- task: Radical Red two-trainer and rival battle checks.
- task: Gen 1 and Gen 2 battle outcome fixtures.
- task: names read as garbage at the Gen 1 and Gen 2 title screen.
- task: a play time frame counter of 60 drops `player` for that read.
