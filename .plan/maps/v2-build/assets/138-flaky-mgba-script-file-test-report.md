# 138: Fix the flaky test for the rewritten mGBA script

## Cause

`regenerateBridges` in `server/src/main.ts` set the served script first and wrote the installed file afterwards. A request in between saw the new script while the file still held the old one.

Proof: with a temporary 500 ms delay before the write in `installBridges`, the test failed before the change and passed after it.

## Decisions

| Question | Options | Choice | Who | Audit |
|---|---|---|---|---|
| Fix the test or the write order? | Make the test poll the file; write the file before serving the new script | Write order. Served and installed now agree for every reader, not only the test. | agent | approved |

A failed write is still logged and the new script is still served, as before.

## Checks

- `bun test` with `lua5.4` as `lua`: 1900 pass, 21 skip, 0 fail. With this machine's default Lua 5.5, one test that requires Lua 5.3 or 5.4 fails.
- `bun run typecheck` and `bun run lint` pass.
- CI run 52754294306 on the branch passed.

## Audit

Council round 1: APPROVE. claude claude-opus-5-6 9, gemini gemini-4-neon 10. The gpt seat was skipped: 17 Copilot credits left. No problems raised.
