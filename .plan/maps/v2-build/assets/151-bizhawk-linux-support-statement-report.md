# Decision report: Does v2.0 support BizHawk on Linux when the user adds LuaSocket?

Ticket: [151](../tickets/151-bizhawk-linux-support-statement.md). Result: [amendment 151](./151-bizhawk-linux-support-statement.md). Type: grilling, auto mode. Gates: wayfinder-runner's own.

## Decisions

The main thread wrote the questions and recommendations. The grilling subagent (opus) answered in the owner's place over two rounds and marked nothing as needing the owner.

| # | Question | Options | Choice | By |
| --- | --- | --- | --- | --- |
| 1 | Support level | Supported with LuaSocket as a requirement; best effort; unsupported | Supported. The subagent narrowed it to x64 and to naming what was tested | recommended, accepted |
| 2 | Ship LuaSocket ourselves? | No; bundle a `core.so` | No | recommended, accepted |
| 3 | Condition before release | Owner's smoke test must pass; none | Must pass, on Linux. The subagent added "on Linux" | recommended, changed |
| 4 | Viewer | Always show a Linux step; only when the program runs on Linux; nothing | Always show. The subagent reworded it to mean BizHawk's machine | recommended, changed |
| 5 | README | A "BizHawk on Linux" part; one sentence with a link | The part | recommended, accepted |
| 6 | Console message | Add the Debian and Ubuntu package; leave it | Add it | recommended, accepted |
| 7 | Who builds it | New ticket; reopen 147 | New ticket. The subagent added a Debian or Ubuntu check | recommended, extended |
| 8 | If the smoke test fails | Fix bridge bugs, reopen only for BizHawk or LuaSocket causes | As recommended | recommended, accepted |
| 9 | Windows was never run | Hands-on ticket; state the gap | Hands-on ticket | recommended, accepted |

## Facts checked for this ticket

- BizHawk 2.11.1's README lists Mono and Lua 5.4 as Linux dependencies.
- The `lua-socket` file lists for Debian 12, Debian 13 and Ubuntu 24.04 (amd64, read 2026-12-30) include `lua/5.4/socket/core.so`. Not run with BizHawk.
- Fedora has `lua-socket`. Its Lua version was not checked, so the text leaves Fedora out.

## Audit

Council round 1: APPROVE. Claude `claude-opus-5-6` scored 8. Gemini was skipped (1% of its 5-hour quota left) and GPT was skipped (17 Copilot credits left).

Three minor problems, all fixed: the tested table claimed the package setup for the built bridge without a source, ticket 147's item doesn't say Linux, and this report was linked before it existed. None declined.
