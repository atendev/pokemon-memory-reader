# Changelog

Each release's notes come from the section with its version in the heading. The release workflow reads the section for the tag and fails if it is missing or still has a "To do." or "Not released yet." line. Write the section on the branch before you tag.

## 2.0.0-beta.1

The first beta of version 2, which is a rewrite. The Lua script from 1.x is now one program with its own viewer, and it works with mGBA and RetroArch as well as BizHawk. To set it up, see [Getting started](https://github.com/atendev/pokemon-memory-reader/blob/v2.0.0-beta.1/README.md#getting-started).

### New since 1.x

- **Emulators:** mGBA, BizHawk and RetroArch. The program finds the running one by itself.
- **Viewer:** a page on your own computer that shows your party, the current battle, your PC boxes, and your trainer and bag.
- **Battles:** both sides' active Pokémon, the turn, and the result. The viewer hides the opponent's Pokémon you haven't seen yet, unless you ask to see them. Once one is out, its held item and moves are shown.
- **PC boxes:** every box, with a few limits in RetroArch listed below.
- **API:** `/status`, `/party`, `/player`, `/bag`, `/battle` and `/boxes` under `http://127.0.0.1:7425/api/v2`. `/events` sends changes as they happen.
- **Sprites:** downloaded when first needed and kept on your computer. You can use [your own images](https://github.com/atendev/pokemon-memory-reader/blob/v2.0.0-beta.1/docs/icon-packs.md) instead.
- **Update check:** the program tells you when a newer version is out. It never installs anything, and you can [turn the check off](https://github.com/atendev/pokemon-memory-reader/blob/v2.0.0-beta.1/README.md#update-check).

### Coming from 1.x

- Start the program instead of loading `main.lua`. BizHawk now loads `bizhawk.lua`.
- The API moved from `http://localhost:8080` to `http://127.0.0.1:7425/api/v2`, and its JSON changed. Tools made for 1.x don't work with version 2.
- The 1.x downloads stay on the releases page.

### Supported games

Only the US versions are supported.

- **Checked on a real game:** Red, Crystal (1.1), Ruby (1.1), Emerald, FireRed (1.0) and the hack Radical Red 4.1.
- **Not checked yet:** Blue, Yellow, Gold, Silver, Crystal (1.0), Ruby (1.0 and 1.2), Sapphire, FireRed (1.1) and LeafGreen. They should work. If one doesn't, please [open an issue](https://github.com/atendev/pokemon-memory-reader/issues).

### Known limits

- The API can still change until its npm package has a beta. Release notes will list each change.
- The API has no password. While the program runs, any website open in a browser on your computer can read the game data. See [Who can read your game data](https://github.com/atendev/pokemon-memory-reader/blob/v2.0.0-beta.1/README.md#who-can-read-your-game-data).
- In RetroArch, the Gambatte and SameBoy cores can't show every PC box. See [which boxes each core can read](https://github.com/atendev/pokemon-memory-reader/blob/v2.0.0-beta.1/README.md#retroarch-and-game-boy-pc-boxes).
- In a Ruby, Sapphire, Emerald, FireRed or LeafGreen link battle, the player who joins sees no battle.
- In Gold, Silver and Crystal, the rival has no name in the later fights.
- In the Game Boy games, if you start the program after a wild Ditto has used Transform, it shows your own Pokémon's moves, DVs and shininess as the Ditto's.
