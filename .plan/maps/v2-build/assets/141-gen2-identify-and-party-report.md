# Gen 2 identify and party: decision report

All decisions were made by the implementer in auto mode. No questions went to the owner.

| Question | Options | Choice |
|---|---|---|
| Where do header checksums come from without a ROM? | Public values; no header blocks | Public values: Gold 0x682D and Crystal 1.0 0x129F (Data Crystal), Crystal 1.1 0x18D2 (GBAtemp header dump thread). The header checksum computed from pret's `rgbfix` flags matches Data Crystal for Gold (0x4B) and Crystal 1.0 (0x27). |
| What does Silver do, with no public global checksum? | Guess; drop Silver; ship without a header block | No `identify.header`. Silver identifies by hash only, so a hashless emulator needs a manual pick. `header` is now optional in `GbProfileDefinition`. |
| How many Crystal profiles? | One; two | Two, for 1.0 and 1.1. 1.1 is the primary revision (spec §12.6). |
| Where do type, gender ratio and dex come from? | Struct; reference data | Reference data. Items are keyed gold, silver and crystal; landmarks crystal only. |
| What about placeholder names? | Print; null | Item names `TERU-SAMA` and `?` are null. Landmarks 0, 0x7E and 0x7F give a null name. |
| When are `met` and `ot.gender` set? | Always; Crystal only | Crystal only, and null when both caught bytes are 0. Caught level is reported as stored. |
| Is Gen 2 marked supported? | Yes; no | No, until real captures ([148](../tickets/148-verify-new-formats-on-real-games.md)). |

## Audit

Council round 1, `claude` (claude-opus-5-6): APPROVE, 8, no blocking problem. `gemini` skipped (5-hour quota at 1%). `gpt` skipped (17 Copilot credits left).

| Minor problem | Outcome |
|---|---|
| CI had not run, so "Tests pass in CI" was unproven | Fixed: the branch is pushed and CI ran. |
| Silver has no header block | Ticket 148 now asks to add it and to check the other checksums. |
| No test that Silver identifies by hash, or that the Crystal revisions differ by header | Fixed: cases added to `server/test/gen2/tracer.test.ts`. |

No minor problem was declined.
