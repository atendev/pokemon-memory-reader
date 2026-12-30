# Checklist: BizHawk bridge on Windows x64

For [Run the BizHawk bridge on Windows x64](../tickets/160-bizhawk-bridge-windows-check.md). State: not run yet.

## You need

- A Windows x64 PC with BizHawk (x64).
- `pokemon-memory-reader.exe`, built from this branch with `bun scripts/build-exe.ts --target bun-windows-x64-baseline --outfile out/pokemon-memory-reader.exe`.
- A Gen 3 Emerald (US) ROM and a save with at least one Pokémon in the party.

## Steps

1. Copy the `.exe` to the Windows PC and double-click it. Leave its window open. If Windows warns about an unknown publisher, choose **More info**, then **Run anyway**.
2. Open BizHawk, load the ROM and the save.
3. In BizHawk, open **Tools > Lua Console**, then **Script > Open Script**. Pick the `bizhawk.lua` that the app's window names.
4. Open `http://localhost:7425` in a browser. The Party screen should show your party. If it asks which game this is, pick Emerald.
5. Pause BizHawk (**Emulation > Pause**). Leave the Party tab open and wait 10 seconds.
6. While still paused, open `http://localhost:7425/api/v2/status` in a second tab and copy all of the text.

## Result

| Result | Pass when | Recorded |
| --- | --- | --- |
| The viewer shows a party | Step 4 shows your party | |
| The app gets answers while BizHawk is paused | The step 6 text has `"stalled":false` and `"name":"BizHawk"` | |
| BizHawk version | `adapter.bridge.emulator.version` in the step 6 text | |

If a step fails, note which one and copy the BizHawk Lua Console text and the app window's text.
