# BizHawk bridge: decision report

State: done. The owner's smoke test passed on Linux.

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
- Owner's smoke test, reported by the wayfinder-master thread: PASS on their Linux desktop with BizHawk 2.11.1 and LuaSocket, started with `--lua=` by a wizard script. The party showed up.
- Not checked: Windows, loading through the Lua console menu, the pause hotkey.
- After merging `wayfinder/v2-build-master`: 2095 tests pass, 21 skipped, lint, type check and smoke script pass.
- `impeccable detect` ran on the two viewer files.

## Audit

Council round 1, one seat: claude claude-opus-5-6, APPROVE, 8. Gemini skipped (5-hour quota 1% left). GPT skipped (17 Copilot credits left).

Declined minor problems:

- Cached game not rebuilt when the same ROM restarts on another core: the cores checked give the same memory names and sizes.
- Connection screen doesn't say Linux needs LuaSocket: [ticket 151](../tickets/151-bizhawk-linux-support-statement.md) decides what is said about Linux. The script's console message already says it.
