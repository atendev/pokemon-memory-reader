/** Feeds the real program a committed RAM fixture through a fake mGBA bridge, with no emulator or ROM. */
import { writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import { loadFixture, recordedRegions } from "../../src/fixture/file";
import { FakeBridge } from "../bridge/fake-bridge";
import { emeraldMemory, serve } from "./emerald-memory";

const GBA_ROM_BYTES = 0x1000000;

export function freePort(): Promise<number> {
  return new Promise((done, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() =>
        typeof address === "object" && address
          ? done(address.port)
          : reject(new Error("no port")),
      );
    });
  });
}

/**
 * A started bridge serving an Emerald US 1.0 fixture (path of the `.fixture.json` file). Writing to
 * `memory` changes what the program reads next.
 */
export async function fixtureBridge(fixturePath: string) {
  const fixture = await loadFixture(fixturePath);
  if (fixture.profileId !== "emerald-us-1.0")
    throw new Error(
      "only emerald-us-1.0 fixtures have a synthetic header here",
    );

  const memory = emeraldMemory([]);
  const rom = new Uint8Array(GBA_ROM_BYTES);
  rom.set(memory.rom);
  memory.rom = rom;
  memory.ewram.fill(0);
  for (const { domain, offset, bytes } of recordedRegions(fixture))
    memory[domain].set(bytes, offset);

  const bridge = new FakeBridge();
  bridge.game = {
    platform: "gba",
    romName: "Emerald",
    // Emerald US 1.0's CRC32, so identification is exact.
    crc32: "1f1c08fb",
    sha1: null,
    domains: { rom: rom.length, ewram: 0x40000, iwram: 0x8000 },
  };
  bridge.onRead = (read, socket) =>
    bridge.reply(socket, read.id, serve(memory, read.ranges));
  bridge.start();
  return { bridge, memory };
}

/**
 * Writes a config that pins the program to the fake bridge. Every other emulator endpoint gets an
 * unused port, so a real emulator on this machine is never touched.
 */
export async function writeBridgeConfig(dataDir: string, bridgePort: number) {
  await writeFile(
    join(dataDir, "config.json"),
    JSON.stringify({
      adapter: "mgba",
      adapters: {
        mgba: { host: "127.0.0.1", port: bridgePort },
        bizhawk: { host: "127.0.0.1", port: await freePort() },
        retroarch: { host: "127.0.0.1", port: await freePort() },
      },
      icons: { mode: "local", baseUrl: null },
    }),
  );
}

/** The environment the program needs to decode a fixture offline. */
export const FIXTURE_ENV = {
  PMR_UPDATE_CHECK: "off",
  // The support flags are false until the owner confirms fixtures (spec §12.8).
  PMR_ASSUME_SUPPORTED: "gen3",
};
