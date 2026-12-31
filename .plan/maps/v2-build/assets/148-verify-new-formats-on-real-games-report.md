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

## Not checked

- Battle against two trainers (amendment 143 check 2): not done.
- Radical Red rival name: unconfirmed, the wizard records nothing for a pass.
- Crystal 1.0 header checksum: no ROM.
- mGBA 0.10 and BizHawk cartridge RAM reads.
- Title screen: checked by the agent with no save file, not with one. Boxes read empty; names read as `U+FFFD`.

## Audit

Pending.
