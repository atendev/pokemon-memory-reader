# Record the baseline: decision report

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Where is latency timed? | inside the server; from outside, at the fake emulator and a stream client | from outside, so the audit can restructure the server without breaking the script. It includes both loopback hops, so it overstates the server's share | runner |
| What is measured? | the source; the built executable | the built executable, as users run it. The test runs from source to stay fast | runner |
| Which game state? | a party only; a wild battle | a wild battle, which fills every resource | runner |
| Which data changes? | several resources; the first party member's HP | HP, which sits outside the encrypted data | runner |
| Reuse the fake emulator setup? | copy it from `verify.ts`; move it to test support | moved to `server/test/support/fixture-bridge.ts`, used by both | runner |
| App size differed between checkouts (stale notices file) | leave it; build as a release does | run `bun run notices` before building | runner |
| Startup moves by about a quarter | pin to fast cores; record the range and compare back to back | record and compare. Pinning did not remove the movement | runner, after the audit |

## Checks

- `bun test`: 2178 pass, 21 skip, 1 fail. The failure is the Lua 5.3 or 5.4 version test; this machine has 5.5.
- `bun run lint` and `bun run typecheck` pass.
- Three full runs, one from a clean checkout, gave comparable numbers.
- Not checked: the script on macOS or Windows. It is Linux only.

## Audit

Council, one seat (claude, `claude-opus-5-6`). Gemini was skipped because its weekly quota was used up, GPT because 17 Copilot credits remained.

- Round 1: disapproved, 7. Startup time did not repeat (blocking), and the processor range was too narrow (minor). Both fixed.
- Round 2: approved, 9, no problems.

No problems declined. No gates skipped.
