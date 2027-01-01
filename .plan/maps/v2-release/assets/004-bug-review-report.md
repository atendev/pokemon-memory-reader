# Bug review: decision report

Every problem found and its result is in [Bug review findings](./004-bug-findings.md).

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| Who reviews? | one reviewer; one per area | six fresh `sonnet` reviewers, one per area | runner |
| Who fixes? | one agent; split by files | three `sonnet` fixers on separate files, the rest and a read of every change by the runner | runner |
| Name of the later rival fights in Gen 2 (A2) | leave it; add an address | leave it | user |
| Link battles for the joining player (B1) | leave it; an untested fix | leave it | user |
| Recording across a moved save block (F6) | leave it; change the file format | leave it | user |
| Attaching after a wild Ditto's Transform (A1b) | leave it; read the real DVs | leave it | user |
| A transformed wild mon's party entry | new addresses; keep the entry read before | keep the entry read before, with current HP and status | runner |
| What tells two games apart after a reconnect | the profile; the profile and the ROM | the profile, then the hashes, then the header and content name | fixer |
| Unloading and loading the same game again | reset the battle count; keep it | keep it, as spec §7.8 resets it only for another game | fixer |
| A base-game pick when one ROM gets its own pick | forget it; keep it | keep it. The forget existed so an old entry can't win, and a ROM's own pick already wins | runner |
| A broken user profile | stop the start; warn | warn and go on, as the loader already did for a failed check | runner |
| Largest profile file | no limit; 1 MB | 1 MB, a hundred times the largest built-in one | runner |
| A bad `host` | IP addresses only; refuse characters no address has | refuse the characters, since spec §9.2 allows names, and say how to fix a start that fails | runner |
| What to print for `0.0.0.0` | the addresses only; this machine's too | `Viewer: http://127.0.0.1:7425` first, which the browser opens, then `On your network:` lines | runner |
| `::` | as before; like `0.0.0.0` | like `0.0.0.0` | runner |
| A flag over a setting the file doesn't hold | show the default as waiting; show nothing waiting | nothing waiting | runner |
| The `.bad` copy of a damaged picks file | overwrite it; number the next ones | `.bad`, `.bad.2`, `.bad.3` | runner |

Spec §5.2, §9.2, §9.5 and §9.7 now say so.

## Checks

- `bun test`: 2262 pass, 22 skip, 1 fail. The failure is the Lua 5.3 or 5.4 version test; this machine has 5.5.
- `bun run lint` and `bun run typecheck` pass.
- `server/test/e2e` on a fresh compiled build: 15 pass.
- The program bound to `0.0.0.0` and to `::` let this machine save settings through `127.0.0.1` and through its network address.
- Each fix has a test that fails on the old code. The three fixers saw theirs fail before the fix. The runner ran its own against the old code afterwards, and all 16 cases failed, as did the three added during the audit. Three guard tests, for the game identity, a new battle and the recorder's refusal, have no failing state.
- No test of their own: the emulator, icon and log timers that moved to the steady clock with E7, and the browser opening the loopback address (D8), which is the printed viewer URL.
- Not checked: Windows, macOS, real emulators, link battles.

## Audit

Council, two seats: claude (`claude-opus-5-6`) and gpt (`gpt-6.1-sol`). Gemini was skipped because its weekly quota was used up.

- Round 1: claude disapproved, 7. The coverage list left out files in `api/` and `internal/` outside `src` (blocking), RetroArch's probe result compared two wall-clock times (minor), and a settings save could drop a permission bit (minor). gpt approved, 9.
- All three are fixed. Reading the missing files found F7, the `repository` field npm needs.
- Round 2: both approved, 9 and 9, with no problems open and none declined.

Skipped gate: `tdd`'s question about which interfaces to test, since the tests use existing ones.
