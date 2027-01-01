# Bug review findings

Six fresh `sonnet` reviewers went through the code on 2027-01-01, one per area. None saw another's findings. The bridge scripts and the viewer are out of scope. Problems already settled in the [security review](./003-security-findings.md) were not raised again.

"Serious" means a normal user gets wrong data, a crash, a hang or lost files in ordinary use. "Minor" is real but rare or limited. "Note" has little effect.

## Findings

| # | Finding | Severity | Result |
| --- | --- | --- | --- |
| A1 | Red to Crystal: after a wild Ditto uses Transform, `opponent.party` and `lastBattle.opponentParty` show the player's species, moves, stats, DVs and shininess | serious | fixed: the entry read before the Transform is kept, with current HP and status |
| A1b | The same, when the program starts after the Transform: species, name, level and HP are right, but the moves, DVs and `shiny` are the player's | note | declined by the user |
| A2 | Gold, Silver and Crystal: trainer class 42 (`RIVAL2`) has the class "RIVAL" and no name | note | declined by the user |
| B1 | Gen 3 link battles: the joining player sees no battle | minor | declined by the user |
| B2 | A hack profile whose name table runs past its own entry size passes the check, then the load throws | minor | fixed: the profile is refused with the reason |
| B3 | Gen 3 max PP is one or two too low for base PP that isn't a multiple of 5, which only hacks have | note | fixed |
| C1, D1 | Profiles in `<data folder>/profiles/` are never read, though spec §5.2 promises it and Settings shows the folder | serious | fixed: every `.json` file is read at startup, and one that can't be used is a warning |
| C2 | The ROM changing while a manual pick is saved stores the pick under the other ROM | minor | fixed |
| C3 | Two picks saved at the same moment: one is lost | minor | fixed |
| C4 | Picking a profile for one ROM deletes the base-game pick that covers the other ROMs of that game | minor | fixed |
| C5 | A second damaged `manual-picks.json` overwrites the `.bad` copy of the first | note | fixed: `.bad`, then `.bad.2` |
| D2 | With `--port 9000` and no config file, Settings shows port 7425 as waiting for a restart. `--host` and `--no-browser` do the same | minor | fixed |
| D3 | A `config.json` that starts with a byte order mark, as Windows PowerShell 5 writes it, counts as broken: the program runs on defaults and refuses saves | minor | fixed, for `manual-picks.json` and profiles too |
| D4 | Saving settings replaces a symlinked `config.json` with a plain file and resets its permissions | minor | fixed |
| D5 | A typo in `host`, such as `127.0.0,1`, can be saved from the viewer, and every later start exits | minor | fixed: such a value is refused. An address this machine doesn't have still stops the start, and the message now names the file to fix and the flag to start with |
| D6 | `--host ""` binds every address | minor | fixed: it prints the usage and exits 2 |
| D7 | A read-only data folder that already has its subfolders is not noticed at startup | note | fixed |
| D8 | With host `0.0.0.0` the browser opens `http://0.0.0.0:7425`, which Windows can't open | note | fixed |
| D9 | A stuck event-stream client is only closed once another event arrives | note | fixed |
| D10 | After a save, `GET /settings` still gives a live setting's source as `default` | note | fixed |
| D11 | An empty `APPDATA` or a relative `XDG_*` folder puts the data into the working folder | note | fixed |
| E1 | Any disconnect and reconnect to the same game resets `battleId` and `lastBattle`, against spec §7.8 | serious | fixed: only another game resets them |
| E2 | `GET /player` or `/bag` after 5 s without a request answers 503 when the game moved its save data meanwhile | minor | fixed |
| E3 | Pinning an emulator that isn't running, then going back to `auto`, leaves the running one unused until a restart | minor | fixed |
| E4 | When reading a trainer's data fails once, it isn't tried again until the battle changes | minor | fixed |
| E5 | Changing a manual pick for Radical Red reads the name tables while another read runs, and one of them fails | minor | fixed |
| E6 | Red to Crystal: a soft reset during a battle reports it as won | serious | fixed: `unknown` |
| E7 | Setting the computer's clock back keeps old boxes fresh and delays reads until it catches up | note | fixed: intervals use a clock that can't jump. What is left is the 2 s before a log warning about a battle that fails validation |
| E8 | An unexpected error while loading a profile leaves the game half identified, or retries every tick | note | fixed: one log line, and the ROM stays unidentified |
| F1 | `--anonymize` on a Gen 1 recording leaves the owner's name and ID in box 1, while the file says it is anonymized. No committed file is marked anonymized | serious | fixed, and a rewrite that names a region no decoder has now stops the tool |
| F2 | A Gen 1 or Gen 2 hack profile shows the wrong icons | minor | fixed |
| F3 | Icon downloads waiting in line ignore the 60 s pause after a network error, and a switch to Local or Off | minor | fixed |
| F4 | Gold, Silver and Crystal: Max Elixer shows the Elixer icon | minor | fixed in the generator and its output |
| F5 | `fixture:approve` accepts a made-up owner name in `lastBattle.opponentParty` as checked | minor | fixed |
| F6 | `fixture:capture --append` refuses once a Gen 3 game has moved its save data | note | declined by the user |
| F7 | `api/package.json` has no `repository`, so npm would refuse the release workflow's publish: [trusted publishing](https://docs.npmjs.com/trusted-publishers) needs it to match the GitHub repository. Found by the runner while closing a gap in the coverage | serious | fixed |
| S1 | From the security review: with host `0.0.0.0` the program prints `http://0.0.0.0:7425` and not one address per network, and the viewer opened from one of them can't save settings | minor | fixed, for `::` too |

## Declined, with the reason

- **A1b.** It needs a new address in seven profiles, the moves would stay wrong, and only this start order is affected.
- **A2.** The game keeps the name elsewhere for those fights. It needs a new address in four profiles, and no recorded battle exists to check it.
- **B1.** It can't be tested without a recorded two-player battle, and a guess could show wrong data where now nothing is shown.
- **F6.** Only developers meet it, the refusal is clear, and the fix changes the fixture file format.

## Coverage

| Area | Files |
| --- | --- |
| A | `format/gb`, `gen1`, `gen2`, `bytes.ts`, `regions.ts`, `play-time.ts`, `types.ts`, the Game Boy profiles |
| B | `format/gen3`, `cfru`, `registry.ts`, `support.ts`, `romtables`, the Game Boy Advance profiles |
| C | `profile/*.ts`, `identify`, `reference`, and every profile and data file by script |
| D | `main.ts` and every other file directly in `server/src`, `app/app.ts`, `app/route-table.ts`, `app/stream.ts`, `update`, `internal/src` |
| E | `loop`, `resource`, `adapter/memory.ts`, `adapter/types.ts`, `adapter/selector.ts`, `adapter/retroarch/adapter.ts` |
| F | `api/src`, `api/scripts`, `api/package.json`, `api/README.md`, both `api/tsconfig` files, `fixture`, `icons` |
| Runner, after the council asked | `api/CHANGELOG.md`, `api/release-notes.md`, `api/LICENSE`, `internal/package.json`, `internal/tsconfig.json`, and `api/package.json` again |
| Security review | `app/guards.ts`, `adapter/bridge`, `adapter/retroarch` |

Large data files (`gen1-en.json`, `gen2-en.json`, `gen3-en.json`, `icon-maps.json` and 18 of the 19 profiles for area C) were checked by script, not read line by line.

## Checked and found sound

- **Decoders:** stat, DV, IV, gender, shiny, nature and Hidden Power formulas, decryption and checksums, struct layouts, box handling, badges, money and play time, and battle flags.
- **Profiles and reference data:** all 19 profiles load with no shared hash, `extends` loops and missing parents give errors, and sampled species, moves and items are right.
- **Startup and settings:** missing, empty, broken and newer config files, shutdown, the update check, and the order of first values and later events.
- **Read loop:** late reads after a game change are dropped, demand counting, no queue after a slow read, and sleep doesn't count as a stall.
- **Package:** `close()` during connect, throwing callbacks, bad JSON events, and types that match the schemas.

## Not checked

- Windows and macOS behaviour, and real emulators.
- Link battles, and a real Transform or soft reset. Those rest on the pret disassemblies and made-up memory.
- The Yellow, Gold, Silver and Crystal battle addresses one by one against the symbol files. The generator takes them from there.
