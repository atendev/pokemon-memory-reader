# Security review: decision report

Every problem found and its result is in [Security review findings](./003-security-findings.md).

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Who reviews? | one reviewer; one per side | two fresh `sonnet` reviewers, one for web and network, one for emulators | runner |
| May any website read `/api/v2`? | keep; limit to chosen sites | keep, and say so in the README | user |
| Settings are locked on the machine when bound to one network address | keep loopback only; accept this machine's own addresses | accept its own addresses. Spec §9.5 is updated. The debug route stays loopback only | user |
| Limit on open event streams (W5) | add a limit; leave it | leave it | user |
| Late RetroArch replies (E7) | pause after a lost packet; leave it | leave it | user |
| RetroArch can't be reached | exit; count it as no reply | no reply, one warning per outage, and the next probe opens a new socket | runner |
| How often may a bridge's lines be logged? | every time; limited | complaints once a minute, games once a second | runner |
| A badly formed ROM hash | drop the hash; refuse the message | refuse the message | runner |
| A manual pick list while the game keeps changing | wait without end; give up | give up after three tries with an empty list | runner |
| Log lines from the read loop | limit each call; limit the whole loop's log | a line that repeats within 10 seconds is dropped, for the whole loop. Debug lines all pass | runner, after the audit |
| Icon files that never end | read in pieces; check first | check the kind and size before reading | runner |
| The release link in the update check | check GitHub's address; build our own | build it from this repo's address and the version | runner |
| Size limit for the update check's answer | 1 MB; 16 MB | 16 MB, well above what 100 releases take | runner |
| Showing the viewer in a frame on another site | a header only, which leaves runs from source open; a check in the page too | both. The viewer is outside the audit, but two lines there close the gap | user |
| Strict code quality review on this change | now; leave it to [Run the strict code review](../tickets/011-strict-review.md) | leave it to that ticket | user |

## Checks

- `bun test`: 2195 pass, 22 skip, 1 fail. The failure is the Lua 5.3 or 5.4 version test; this machine has 5.5.
- `bun run lint` and `bun run typecheck` pass.
- `server/test/e2e` on a fresh compiled build: 15 pass.
- The compiled program, bound to this machine's network address, let the same machine save settings.
- Each fix had a test that failed first, except the README text.
- In headless Chromium, the viewer run from source drew inside another page before the fix and not after. Opened directly, it still works.
- Not checked: Windows, macOS, real emulators and OBS.

## Audit

Council, one seat (claude, `claude-opus-5-6`). Gemini was skipped because its weekly quota was used up, GPT because 17 Copilot credits remained.

- Round 1: disapproved, 6. The read loop still logged a line per game change (blocking), the frame header is missing from source runs (minor), and spec §9.5 still said loopback only (minor).
- Round 2: approved, 8. One minor problem left: source runs had no frame protection. Fixed afterwards with the check in the page, which got no further round because it was minor.

Skipped gate: `tdd`'s question about which interfaces to test, since the tests use existing ones.
