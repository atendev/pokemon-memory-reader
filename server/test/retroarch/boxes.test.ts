import { afterEach, describe, expect, test } from "bun:test";
import { createRetroArchAdapter } from "../../src/adapter/retroarch/adapter";
import { silentLog } from "../../src/log";
import { createReadLoop } from "../../src/loop/read-loop";
import { ManualClock } from "../bridge/manual-clock";
import { boxBytes, CHARMANDER } from "../gen1/encode";
import { type Memory, put, redMemory, registry } from "../gen1/memory";
import { ALL_SUPPORTED } from "../support/supported";
import { type Descriptor, FakeRetroArch } from "./fake-retroarch";

const closers: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  for (const close of closers.splice(0)) await close();
});

async function until(condition: () => boolean, ms = 3000): Promise<void> {
  const deadline = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 2));
  }
}

/** What every GB core maps alike: ROM, both WRAM halves, HRAM and the first SRAM bank. */
const shared = (memory: Memory): Descriptor[] => [
  { start: 0x0000, bytes: withLogo(memory.rom) },
  { start: 0xa000, bytes: memory.sram.subarray(0, 0x2000) },
  { start: 0xc000, bytes: memory.wram.subarray(0, 0x1000) },
  { start: 0xd000, bytes: memory.wram.subarray(0x1000) },
  { start: 0xff80, bytes: memory.hram },
];

/** The first bytes of the logo every Game Boy cartridge carries. */
const withLogo = (rom: Uint8Array) => {
  const copy = rom.slice();
  copy.set([0xce, 0xed, 0x66, 0x66], 0x104);
  return copy;
};

/** Bytes that would decode as a full box, to show where a core answers with something else. */
const notSram = (length: number) => new Uint8Array(length).fill(1);

const CORES = {
  mgba: (memory: Memory) => [
    ...shared(memory),
    { start: 0x16000, bytes: memory.sram.subarray(0x2000) },
  ],
  gambatte: shared,
  // SameBoy on a Game Boy Color mirrors its WRAM banks from 0x18000.
  sameboyColor: (memory: Memory) => [
    ...shared(memory),
    { start: 0x10000, bytes: notSram(0x6000) },
    { start: 0x18000, bytes: notSram(0x6000) },
  ],
  // On an original Game Boy its empty descriptor claims 64 KiB past WRAM.
  sameboyMono: (memory: Memory) => [
    ...shared(memory),
    { start: 0x10000, bytes: notSram(0x10000) },
  ],
};

async function boxesFrom(core: keyof typeof CORES) {
  const memory = redMemory();
  put(memory, "sBox7", boxBytes([CHARMANDER]));
  const fake = new FakeRetroArch();
  const system = core === "mgba" ? "game_boy_advance" : "game_boy";
  fake.status = `GET_STATUS PLAYING ${system},Pokemon - Red Version`;
  fake.descriptors = CORES[core](memory);
  await fake.start();
  closers.push(() => fake.stop());
  const clock = new ManualClock();
  const adapter = createRetroArchAdapter(
    { host: "127.0.0.1", port: fake.port },
    { clock, log: silentLog },
  );
  closers.push(() => adapter.close());
  adapter.setMode("live");
  const loop = createReadLoop({
    supported: ALL_SUPPORTED,
    adapter,
    registry,
    pollHz: 20,
    clock,
    log: silentLog,
  });
  closers.push(() => loop.close());
  await until(() => loop.status().state === "game");
  const result = await loop.get("boxes");
  if (!result.ok) throw new Error("the boxes did not read");
  return result.value.boxes;
}

describe("Gen 1 boxes through the fake RetroArch", () => {
  test("reads every box from the mGBA core", async () => {
    const boxes = await boxesFrom("mgba");
    expect(boxes.map((box) => box.readable)).toEqual(Array(12).fill(true));
    const names = (box: number) =>
      boxes[box]?.slots.flatMap((mon) => (mon ? [mon.species.name] : []));
    expect(names(6)).toEqual(["CHARMANDER"]);
    expect(names(11)).toEqual(["RATTATA"]);
  });

  test.each(["gambatte", "sameboyColor", "sameboyMono"] as const)(
    "reports every saved box unreadable on %s",
    async (core) => {
      const boxes = await boxesFrom(core);
      expect(boxes.flatMap((box) => (box.readable ? [box.index] : []))).toEqual(
        [1],
      );
    },
  );
});
