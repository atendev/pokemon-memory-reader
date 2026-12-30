# Decision report: Gen 1 boxes follow the box count

The decoder rules come from amendment 152 §1 to §5. These are the choices made while building, all by the agent (auto mode).

| Question | Options | Choice |
|---|---|---|
| Keep `hasStaleBoxes`? | remove, or rename | Renamed to `keepsBoxesInSaveRam`: the unreadable text still needs it. |
| Gen 1-2 unreadable text | name each cause separately, or one text for both | One text: "Either save RAM can't be accessed or the game's data for the box isn't valid." The API doesn't say which it was. |
| Spec §6.5 and §7.9 text | edit the v2-rebuild spec, or leave the amendment to override it | Left. The ticket's list doesn't include the spec. |

## Audit

Council APPROVE in round 1: claude (claude-opus-5-6) 9, no problems. Skipped: gemini (5-hour quota at 1%), gpt (Copilot credits 17).

## Checks

- `LUA_BIN=lua5.4 bun test`: 2045 pass, 21 skip, 0 fail. With the machine's default Lua 5.5, one bridge test fails on the version check.
- `bun run typecheck` and `bun run lint`: clean.
- CI: runs on pull request 102, still pending at hand-back. This child run does not wait for it.
- No real game has confirmed the rules (ticket 148).

## Skipped gates

None.
