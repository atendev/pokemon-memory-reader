# Pokemon Memory Reader

One program that reads Pokémon game memory from mGBA, BizHawk and RetroArch while you play, serves it over a local HTTP API, and shows it in a built-in viewer. Version 2 is a rewrite and is in beta.

## Getting started

1. Download the archive for your system from the [releases page](https://github.com/atendev/pokemon-memory-reader/releases), unpack it and start the program. Windows and macOS [warn about it the first time](#running-a-downloaded-build). The viewer opens in your browser.
2. Connect your emulator:
   - **mGBA:** open **Tools > Scripting**, choose **File > Load script** and pick `mgba.lua`.
   - **BizHawk:** open **Tools > Lua Console**, choose **Script > Open Script** and pick `bizhawk.lua`. On Linux, [install LuaSocket first](#bizhawk-on-linux).
   - **RetroArch:** turn on **Settings > Network > Network Commands**. If you can't see it, turn on **Settings > User Interface > Show Advanced Settings** first. RetroArch needs no script.
3. Load a game. The viewer shows your party.

The viewer has download buttons for both scripts. The program also keeps a copy of each in the `bridges` folder of its data folder, whose path it prints when it starts.

## Looking for v1?

The v1 Lua script is frozen at the [`v1-lua`](https://github.com/atendev/pokemon-memory-reader/tree/v1-lua) tag, and its downloads stay on the [releases page](https://github.com/atendev/pokemon-memory-reader/releases). v1 was released under the GPL-3.0 text in its `LICENSE` file.

## Running a downloaded build

Releases ship one archive per OS. Unpack it and start the program. Windows and macOS warn about it on first run because the program isn't signed by a paid certificate.

### Windows SmartScreen

The Windows build is unsigned, so SmartScreen shows "Windows protected your PC" the first time you start it. This is expected. To continue:

1. Select **More info** on the blue dialog.
2. Select **Run anyway**.

You only do this once per downloaded file. It is the same for Windows on arm64. Some antivirus tools also flag executables compiled with Bun. If yours does, compare the file against `SHA256SUMS` on the release page before you allow it.

### macOS quarantine

The macOS builds are ad-hoc signed and not notarized. After unpacking, run `xattr -d com.apple.quarantine <file>` once, then start the program.

### Supported targets

Windows x64 and Linux x64 are the supported targets. Linux arm64, macOS (x64 and arm64) and Windows arm64 are best effort.

#### BizHawk on Linux

BizHawk on Linux x64 is supported with LuaSocket for Lua 5.4, installed on the machine that runs BizHawk. BizHawk doesn't ship it and neither does this program. The package is `lua54-socket` on Arch and `lua-socket` on Debian and Ubuntu.

Tested with BizHawk 2.11.1:

| Setup                                                          | What was tested                                                  |
| -------------------------------------------------------------- | ---------------------------------------------------------------- |
| Arch, `lua54-socket`                                           | The bridge showed a party in the viewer                          |
| Arch, only that package's `socket/core.so` copied into BizHawk | LuaSocket loaded and answered over a local connection            |
| Debian 13, `lua-socket`                                        | The bridge connected to the program, running a made-up cartridge |

Ubuntu has not been tested.

Instead of installing the package, you can copy `socket/core.so` from your distribution's own Lua 5.4 LuaSocket package into BizHawk's `Lua/socket/` folder.

Without LuaSocket, BizHawk's Lua console prints "PMR bridge stopped: LuaSocket is missing".

BizHawk also needs Mono and Lua 5.4 itself. See [BizHawk's install notes for Unix](https://github.com/TASEmulators/BizHawk#unix).

### Update check

The program looks for a newer release when it starts and every 24 hours after that. The check is on by default. It runs once the server is already listening, so it never blocks or delays startup. If you're offline or GitHub refuses the request, it fails quietly.

- **What it sends:** one request to GitHub for this project's release list, `https://api.github.com/repos/atendev/pokemon-memory-reader/releases?per_page=100`. The `User-Agent` header names the program and its version. No game data, settings or account details are sent. GitHub sees your IP address, as it does for any request.
- **What it receives:** the public list of releases. The program reads each release's version tag, and its draft and prerelease flags.

When there's a newer version, the program prints a line in its console and the viewer shows a banner that links to the release page. It never downloads or installs anything.

To turn the check off, open **Settings** in the viewer, clear **Look for a newer release once a day** and select **Save changes**. This applies right away. You can also add `"updateCheck": false` to `config.json` and restart the program. The program prints that file's path when it starts. If it also says the file isn't created yet, create it with this content:

```json
{ "updateCheck": false }
```

### Who can read your game data

The API has no password. It only reads the game's memory, so nobody can change your game through it.

- **Websites:** while the program runs, any website open in a browser on your computer can read the game data. That includes your trainer name, both trainer IDs, party, bag, battle and PC boxes. This is on purpose, so that overlays hosted on another site work. To stop it, close the program.
- **Other devices:** by default the program answers only your own computer. If you change **Program address** in **Settings**, or start the program with `--host`, everyone on that network can read the game data and open the viewer. Do this only on a network you trust.

Settings can only be changed from the computer the program runs on.

## RetroArch and Game Boy PC boxes

Which PC boxes can be read through RetroArch depends on the core you play on.

| Core              | Boxes that can be read                                                               |
| ----------------- | ------------------------------------------------------------------------------------ |
| mGBA              | All of them                                                                          |
| Gambatte, SameBoy | Red, Blue and Yellow: only the box the game has open. Gold, Silver and Crystal: none |

Gambatte and SameBoy give RetroArch no address for the part of the save that holds the other boxes, so those show as unreadable. Switch to the mGBA core to see them all. The memory layout of each core was checked on RetroArch 1.22.2 with that core's nightly build, using made-up cartridges and saves, not real games.

## Development

v2 is a Bun workspace with `server/`, `viewer/`, `api/`, `internal/` and `bridges/`. Use the Bun version pinned in `package.json`.

```sh
bun install --frozen-lockfile
bun run lint
bun run typecheck
bun test
```

## License

v2 is licensed under GPL-3.0-or-later. See `LICENSE` and `NOTICE`. The `@pokemon-memory-reader/api` package in `api/` is MIT licensed. See `api/LICENSE`.

The compiled program statically links JavaScriptCore (WebKit) and tinycc, which are under the GNU LGPL. Their source is attached to every release and comes from [`oven-sh/WebKit`](https://github.com/oven-sh/WebKit/tree/2e2aa2290fac856d6f451ceacb58f7f5b44dd057) and [`oven-sh/tinycc`](https://github.com/oven-sh/tinycc/tree/05f0fafaa3be31e31d7b4b5c17dc60f62c991171), and the steps to rebuild with your own changes are in [`docs/lgpl-relinking.md`](docs/lgpl-relinking.md).

This project is not affiliated with Nintendo, Game Freak or The Pokémon Company.
