# Decision report: Gen 1-2 boxes, withdrawn mons and early SRAM

Auto mode. The grilling subagent (`opus`) made every choice below. No question needs the owner.

| Question | Options | Choice |
|---|---|---|
| Which slots hold a mon? | below the count / by position / up to the list's end marker | Below the count |
| A count above 20? | that box unreadable / every box unreadable / clamp | That box unreadable |
| Other boxes before the first box change (Gen 1) or save (Gen 2)? | readable and empty / unreadable / decode SRAM | Readable and empty |
| A bad species below the count? | `null` and in `corruptSlots` / `null` and unlisted | In `corruptSlots` |
| Where is Gen 2's current box? | SRAM `sBox` / WRAM, as the spec says | SRAM. The spec was wrong. |
| Gen 2 boxed eggs? | from the species list / not marked | From the species list |
| The "only as fresh as the last save" claim? | remove / keep | Remove |
| A read during a box switch? | accept one wrong read / wait until two reads agree | Accept |
| A box number past the last box? | every box unreadable / treat as box 0 | Every box unreadable |
| Who builds it? | new Gen 1 ticket plus the Gen 2 ticket / one ticket | New Gen 1 ticket plus the Gen 2 ticket |

## Audit

One seat (`claude-opus-5-6`). Gemini was skipped with 1% of its 5-hour quota left, and GPT with 17 Copilot credits left.

- Round 1: APPROVE, 8. Two minor problems, both fixed: spec §7.4 was missing from the replaced text, and the proof that a Gen 1 New Game clears bit 7 was missing.

No problem was declined.

## Checks

The game facts were read from the pret source, not from a running game. This ticket changes no code, so no tests ran.
