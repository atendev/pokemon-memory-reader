# Security review findings

Two fresh `sonnet` reviewers went through the code on 2026-12-31, one for the web and network side, one for the emulator side. Neither saw the other's findings. The bridge scripts and the viewer are out of scope.

"Serious" means a realistic attacker gains control or private data, or the program can be crashed or hung. "Minor" is real but limited. "Note" is hardening.

## Web and network

| # | Finding | Severity | Result |
| --- | --- | --- | --- |
| W1 | A DNS-rebinding page could read the folder paths, OS user name included, from `GET /settings`: only the peer address was checked, not `Host` | minor | fixed |
| W2 | An icon pack file is read whole before its size is checked, so a symlink to `/dev/zero` uses up memory (over 1.5 GB in the test) and a named pipe never answers. The cache read does the same | minor | fixed: the kind and size are checked before the read |
| W3 | Any website open in the browser can read `/api/v2` while the program runs: trainer name, trainer IDs with `secretId`, party | minor, a decision (spec §7.1) | the user keeps it; the README says who can read the data |
| W4 | The viewer can be put in a hidden frame on another site, which could trick the user into a click | note | fixed: the viewer stops before drawing when it is inside another page, and the compiled program also sends `frame-ancestors 'none'` |
| W5 | No limit on open `/api/v2/events` streams. 2,000 that don't read used about 550 MB | note | declined by the user |
| W6 | The update check prints and serves `html_url` from GitHub's answer unchecked, and reads an answer of any size | note | fixed: the link is built from this repo's address, and the answer stops at 16 MB |
| W7 | Bound to one network address, the program refuses settings writes from its own machine too, because that peer isn't loopback. The startup warning says the opposite. Confirmed in a network namespace | minor, a bug in a decision (spec §9.5) | fixed: this machine's own addresses count as local, as the user approved. Spec §9.5 now says so. The debug route still answers loopback only |

## Emulator connection

| # | Finding | Severity | Result |
| --- | --- | --- | --- |
| E1 | The whole program exits when this machine loses its route to RetroArch on another machine: `send` threw `ENETUNREACH` from a timer | serious | fixed |
| E2 | One RetroArch datagram of 65,000 line breaks froze the program for 1.4 to 1.7 s, because of a slow regular expression | minor | fixed |
| E3 | Text from a bridge reached the terminal with its escape codes and line breaks | minor | fixed |
| E4 | A bridge could write log lines without limit (1.7 million in 5 s) through game messages, a second hello and stray replies. The council found that the read loop logs a line per game change too (494,700 in 3 s) | note | fixed: 683,600 game changes in 3 s now give 7 lines |
| E5 | `crc32` and `sha1` from a bridge had no format check, and they become keys in `manual-picks.json` | note | fixed |
| E6 | `GET /manual-picks` could stay open for as long as a bad bridge kept changing the ROM. It needs more than 64 signature ranges, so many installed profiles | note | fixed |
| E7 | A late RetroArch reply can be taken for the answer to a newer read of the same address, because the protocol has no request number | note | declined by the user |

## Declined, with the reason

- **W5.** It only matters after the user turns on network access, and a limit would let the same device use up every slot and lock out the user's own overlays.
- **E7.** It comes from RetroArch's own protocol, shows old data for one update at most, and the next read corrects it. Pausing after every lost packet costs more.

## Left for the bug review

- With host `0.0.0.0` the program prints one address, `http://0.0.0.0:7425`, but spec §9.7 wants one per network address. Once it does, the `Host` check must accept those addresses too, or the viewer opened from one of them can't save settings.

## Checked and found sound

- **Web:** the write guard against cross-site requests, no state change over GET, the debug route's guard, slow event readers, path traversal in icons, bridges and profiles, icon download limits, script injection into the generated Lua, prototype pollution in settings patches, the browser launch, no Bun development routes in the build. Large request bodies are not kept in memory (eight of 120 MB moved it by 5 MB).
- **Emulator:** TCP frame size limits, matching replies to requests, a timeout on every read, reconnecting (82 reconnects to a peer that never closes leaked no file handles), the UDP source check, read bounds, 2.3 million decodes of random bytes over all 19 built-in profiles, and no code that writes emulator memory.

## Not checked

- Windows and macOS behaviour, and real emulators.
- DNS rebinding and private network access in a real browser. The first was tested with a forged `Host`. Framing was tested in headless Chromium, from source.
- UDP packets with a forged source address.
