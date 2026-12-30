# Report: `setImmediate` in server test `flush`

## Decisions

| Question | Options | Choice | By |
|---|---|---|---|
| Which waits count? | only helpers named `flush`; every real-timer wait | only `flush`, as the ticket says. Interval polling loops wait on real sockets or processes and stay | agent, auto mode |

## Checks

- `server/test/loop`, `server/test/api` and `romtables/loop.test.ts`: 322 pass, 0 fail, 10 of 10 runs.
- `bun test`: 2038 pass, 21 skip, 1 fail. The failure is `the Lua core runs under Lua 5.3 or 5.4`, because this machine has Lua 5.5. CI uses 5.3 and 5.4.
- `bun run lint` and `bun run typecheck`: clean.
- Not checked: CI.

## Audit

Council, claude seat only (`claude-opus-5-6`). Gemini skipped (5h quota 1% left), GPT skipped (17 Copilot credits left).

- Round 1: DISAPPROVE 4. Five `flush` helpers were missed because the first search was cut off at 80 lines. Fixed.
- Round 2: APPROVE 8. One minor: CI not yet run. Left for the push run.

Declined: none.
