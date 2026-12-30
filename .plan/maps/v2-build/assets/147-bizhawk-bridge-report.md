# BizHawk bridge: decision report

State: built and reviewed, waiting for the owner to load it in BizHawk.

## Decisions (made by the agent)

| Question | Options | Choice |
| --- | --- | --- |
| Which ROMs send `sha1`? | Per core, or per system | GB, GBC, SGB and GBA when the hash is 40 hex characters. Gambatte, SameBoy and mGBA cores all returned the file's SHA-1 in BizHawk 2.11.1, and a script can't name the core. GBHawk and SubGBHawk did not start without firmware, so they are unchecked. |
| Is SGB a Game Boy? | `gb` or `other` | `gb`. Same ROM and same memory names. |
| `reuseaddr` on Windows | Always, or not there | Not on Windows, where it lets two bridges take one port. Not run on Windows. |
| How to see a ROM change | Events, or compare each turn | Compare system id and hash. The script outlives a ROM change. |
| Connection screen steps for BizHawk (spec §4.11) | Add here, or a new ticket | Added here. No other ticket covers them. |

## Checked

- Lua 5.4 tests: 1998 pass, 21 skipped, 0 fail. Lint and type check clean. Stock `lua` here is 5.5, so tests ran with `LUA_BIN=lua5.4`. Lua 5.3 was not run here.
- Compiled app smoke script passed, with both bridges.
- Real BizHawk 2.11.1 on Linux, in a container: the generated `bizhawk.lua` against the compiled app returned a made-up six-Pokémon Emerald party equal to `smoke-party.expected.json`, after a manual profile pick. A second run could bind the port again.
- Not checked: Windows, the owner's desktop, a real game, loading through the Lua console menu, the pause hotkey.
- `impeccable detect` ran on the two viewer files.

## Audit

Council round 1, one seat: claude claude-opus-5-6, APPROVE, 8. Gemini skipped (5-hour quota 1% left). GPT skipped (17 Copilot credits left).

Declined minor problems:

- Cached game not rebuilt when the same ROM restarts on another core: the cores checked give the same memory names and sizes.
- Connection screen doesn't say Linux needs LuaSocket: [ticket 151](../tickets/151-bizhawk-linux-support-statement.md) decides what is said about Linux. The script's console message already says it.
