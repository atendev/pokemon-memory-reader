# Say what BizHawk on Linux needs: decision report

State: done. CI passed on 4b18d6c (run 52783991329, all five jobs).

## Decisions (made by the agent, auto mode)

| Question | Options | Choice |
| --- | --- | --- |
| Debian or Ubuntu for the package run? | Either, or both | Debian 13. The ticket asks for one. |
| How far to run the Debian check | Socket probe only; the real bridge and app | Real `bizhawk.lua` against the compiled app, with and without `lua-socket`. |
| What the README says about Ubuntu | Name it and stay silent; say it was not tested | Name the package, as amendment 151 does, and say Ubuntu was not tested. |

## Debian result

Docker container, Debian 13 (trixie), `lua-socket` 3.1.0-1+b2, `liblua5.4-0` 5.4.7-1+b2, `mono-complete` 6.12.0.199+dfsg-6, BizHawk 2.11.1 (the same archive as ticket 146), a generated 32 KiB Game Boy loop ROM, no network.

- **With `lua-socket`:** the app logged the bridge hello, the live adapter and the game message. `/api/v2/status` showed adapter `bizhawk`, ROM title `LOOPROM` with its SHA-1, and state `unidentified`, which is right for a made-up ROM. No party was read.
- **Without it:** the Lua console printed "PMR bridge stopped: LuaSocket is missing".
- The package's module is at `/usr/lib/x86_64-linux-gnu/lua/5.4/socket/core.so`, which BizHawk searches.
- The container also needed `libgtk2.0-0t64`, and BizHawk had to run as a user other than root. Neither is about LuaSocket.
- Ubuntu was not run.

## Checked

- 2096 tests pass, 21 skipped, 0 fail (`LUA_BIN=lua5.4`). Lint, type check and smoke script pass.
- The connection screen was looked at in a browser, before and after.
- The Arch party row in the README rests on the owner's smoke test (ticket 147). The package name comes from this machine's pacman log, which shows `lua54-socket` installed on 2026-12-30.

## Audit

Council round 1, one seat: claude claude-opus-5-6, APPROVE, 9. Gemini skipped (5-hour quota 1% left). GPT skipped (17 Copilot credits left).

Both minor notes were about recording the result, and are covered above. None declined.
