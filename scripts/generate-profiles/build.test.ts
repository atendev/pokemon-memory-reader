import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildProfile, renderIndex, renderProfile } from "./build";
import { definitions, gbDefinitions } from "./definitions";
import { parseLedger, rateSignatureEvidence } from "./evidence";
import { parseNoIntroDat, parsePretSha1, resolveHashes } from "./hashes";
import { HAND_WRITTEN } from "./plan";
import { parseLocalSymbols, parseSymFile, requireAnchor } from "./sym";

const excerpt = readFileSync(
  join(import.meta.dir, "fixtures/pokeemerald.excerpt.sym"),
  "utf8",
);
const definition = definitions[0];
if (!definition) throw new Error("no definitions");

const pretSha1 = readFileSync(
  join(import.meta.dir, "fixtures/pokeemerald.rom.sha1"),
  "utf8",
);
const noIntroDat = readFileSync(
  join(import.meta.dir, "fixtures/no-intro-gba.excerpt.dat"),
  "utf8",
);
const source = { pret: "pret/pokeemerald rom.sha1", noIntro: "excerpt.dat" };
const hashes = resolveHashes(
  parsePretSha1(pretSha1, "rom.sha1"),
  parseNoIntroDat(noIntroDat),
  source,
);

const ledger = parseLedger(
  readFileSync(join(import.meta.dir, "signature-ledger.json"), "utf8"),
);
const evidence =
  rateSignatureEvidence(
    [
      {
        id: definition.id,
        repo: definition.source.repo,
        sha1: hashes.sha1,
      },
    ],
    ledger,
  ).get(definition.id) ?? "unconfirmed";

describe("parseSymFile", () => {
  test("keeps global symbols with address and size", () => {
    const symbols = parseSymFile(
      "02000000 l 00000000 ewram\n02024084 g 00000160 gBattleMons\n",
    );
    expect([...symbols.keys()]).toEqual(["gBattleMons"]);
    expect(symbols.get("gBattleMons")).toEqual({
      address: 0x02024084,
      size: 0x160,
    });
  });

  test("rejects a repeated global symbol", () => {
    expect(() =>
      parseSymFile("02000000 g 00000001 a\n02000004 g 00000001 a\n"),
    ).toThrow("duplicate");
  });
});

describe("the Emerald profile", () => {
  const symbols = parseSymFile(excerpt);

  test("is a pure function of the definition and the symbol excerpt", () => {
    const first = renderProfile(
      buildProfile(definition, symbols, hashes, evidence),
    );
    const second = renderProfile(
      buildProfile(definition, parseSymFile(excerpt), hashes, evidence),
    );
    expect(second).toBe(first);
  });

  test("matches the committed file", () => {
    const committed = readFileSync(
      join(
        import.meta.dir,
        "../../server/src/profile/builtin/emerald-us-1.0.json",
      ),
      "utf8",
    );
    expect(
      renderProfile(buildProfile(definition, symbols, hashes, evidence)),
    ).toBe(committed);
  });

  test("matches the committed index", () => {
    const committed = readFileSync(
      join(import.meta.dir, "../../server/src/profile/builtin/index.ts"),
      "utf8",
    );
    expect(
      renderIndex([
        ...[...definitions, ...gbDefinitions].map((d) => d.id),
        ...HAND_WRITTEN,
      ]),
    ).toBe(committed);
  });

  test("records pointers as pointer entries and the signature as little-endian words", () => {
    const built = buildProfile(definition, symbols, hashes, evidence) as {
      addresses: Record<string, unknown>;
      identify: { signature: Array<{ address: string; bytes: string }> };
    };
    expect(built.addresses.gSaveBlock1).toEqual({
      ptr: "0x03005d8c",
      offset: "0x0",
    });
    expect(built.addresses.gPlayerParty).toBe("0x020244ec");
    expect(built.identify.signature[0]).toEqual({
      address: "0x080001bc",
      bytes: "cc033208",
    });
  });

  test("writes the gMapHeader address and the hand-written player block, and the output is stable", () => {
    const built = buildProfile(definition, symbols, hashes, evidence) as {
      addresses: Record<string, unknown>;
      player: Record<string, unknown>;
    };
    expect(built.addresses.gMapHeader).toBe("0x02037318");
    expect(built.player).toEqual({
      badgeFlags: [0x867, 0x868, 0x869, 0x86a, 0x86b, 0x86c, 0x86d, 0x86e],
      moneyOffset: 0x490,
      flagsOffset: 0x1270,
      encryptionKeyOffset: 0xac,
    });
    expect(renderProfile(built)).toBe(
      renderProfile(buildProfile(definition, symbols, hashes, evidence)),
    );
  });

  test("writes the hand-written bag block, and the output is stable", () => {
    const built = buildProfile(definition, symbols, hashes, evidence) as {
      bag: Record<string, unknown>;
    };
    expect(built.bag).toEqual({
      pocketOffsets: [0x560, 0x5d8, 0x650, 0x690, 0x790],
      pocketCapacities: [30, 30, 16, 64, 46],
    });
    expect(renderProfile(built)).toBe(
      renderProfile(buildProfile(definition, symbols, hashes, evidence)),
    );
  });

  test("a missing symbol or a size that isn't a whole number of entries fails", () => {
    const without = new Map(symbols);
    without.delete("gPlayerParty");
    expect(() => buildProfile(definition, without, hashes, evidence)).toThrow(
      "gPlayerParty",
    );
    const odd = new Map(symbols);
    odd.set("gTrainers", { address: 0x08310030, size: 41 });
    expect(() => buildProfile(definition, odd, hashes, evidence)).toThrow(
      "multiple",
    );
  });
});

describe("hash lists", () => {
  test("take SHA-1 from pret and CRC32 from the No-Intro entry with that SHA-1", () => {
    expect(hashes).toEqual({
      sha1: ["f3ae088181bf583e55daf962a92bb46f4f1d07b7"],
      crc32: ["1f1c08fb"],
    });
  });

  test("parsePretSha1 reads pret's line format and rejects a file with no hash", () => {
    expect(parsePretSha1(`${"A".repeat(40)}  pokeemerald.gba\n`, "f")).toEqual([
      "a".repeat(40),
    ]);
    expect(() => parsePretSha1("<html>", "rom.sha1")).toThrow(
      "rom.sha1 lists no SHA-1",
    );
  });

  test("parseNoIntroDat lowercases hashes and ignores entries it cannot read", () => {
    const dat = parseNoIntroDat(noIntroDat);
    expect(dat.size).toBe(13);
    expect([
      ...(dat.get("f3ae088181bf583e55daf962a92bb46f4f1d07b7") ?? []),
    ]).toEqual(["1f1c08fb"]);
  });

  test("a SHA-1 with no No-Intro entry fails and names the SHA-1 and both sources", () => {
    const missing = "0".repeat(40);
    expect(() =>
      resolveHashes([missing], parseNoIntroDat(noIntroDat), source),
    ).toThrow(
      `No-Intro excerpt.dat has no entry with SHA-1 ${missing} (listed in pret/pokeemerald rom.sha1)`,
    );
  });

  test("entries with one SHA-1 and different CRC32 values fail", () => {
    const sha1 = "f3ae088181bf583e55daf962a92bb46f4f1d07b7";
    const clash = `${noIntroDat}\ngame (\n\trom ( name "x.gba" size 1 crc 00000001 md5 ${"A".repeat(32)} sha1 ${sha1.toUpperCase()} )\n)\n`;
    expect(() => resolveHashes([sha1], parseNoIntroDat(clash), source)).toThrow(
      "different CRC32",
    );
  });
});

describe("the pokefirered profiles", () => {
  const read = (name: string) =>
    readFileSync(join(import.meta.dir, "fixtures", name), "utf8");
  const builds = [
    ["firered-us-1.0", "pokefirered"],
    ["firered-us-1.1", "pokefirered_rev1"],
    ["leafgreen-us-1.0", "pokeleafgreen"],
    ["leafgreen-us-1.1", "pokeleafgreen_rev1"],
  ] as const;

  for (const [id, name] of builds) {
    test(`${id} matches its committed file`, () => {
      const def = definitions.find((d) => d.id === id);
      if (!def) throw new Error(`no definition ${id}`);
      const frHashes = resolveHashes(
        parsePretSha1(read(`${name}.rom.sha1`), `${name}.sha1`),
        parseNoIntroDat(noIntroDat),
        { pret: `pret/pokefirered ${name}.sha1`, noIntro: "excerpt.dat" },
      );
      const built = renderProfile(
        buildProfile(
          def,
          parseSymFile(read(`${name}.excerpt.sym`)),
          frHashes,
          "unconfirmed",
        ),
      );
      const committed = readFileSync(
        join(import.meta.dir, `../../server/src/profile/builtin/${id}.json`),
        "utf8",
      );
      expect(built).toBe(committed);
    });
  }

  test("a pokefirered excerpt without gTrainerBattleOpponent_A fails, and B is not required", () => {
    const def = definitions.find((d) => d.id === "firered-us-1.0");
    if (!def) throw new Error("no definition");
    const text = read("pokefirered.excerpt.sym");
    const frHashes = resolveHashes(
      parsePretSha1(read("pokefirered.rom.sha1"), "firered.sha1"),
      parseNoIntroDat(noIntroDat),
      { pret: "pret/pokefirered firered.sha1", noIntro: "excerpt.dat" },
    );
    expect(() =>
      buildProfile(
        def,
        parseSymFile(text.replace(/^.* gTrainerBattleOpponent_A\n/m, "")),
        frHashes,
        "unconfirmed",
      ),
    ).toThrow("gTrainerBattleOpponent_A");
  });
});

describe("the pokeruby profiles", () => {
  const read = (name: string) =>
    readFileSync(join(import.meta.dir, "fixtures", name), "utf8");
  const builds = [
    ["ruby-us-1.0", "pokeruby"],
    ["ruby-us-1.1", "pokeruby_rev1"],
    ["ruby-us-1.2", "pokeruby_rev2"],
    ["sapphire-us-1.0", "pokesapphire"],
    ["sapphire-us-1.1", "pokesapphire_rev1"],
    ["sapphire-us-1.2", "pokesapphire_rev2"],
  ] as const;
  const definitionOf = (id: string) => {
    const def = definitions.find((d) => d.id === id);
    if (!def) throw new Error(`no definition ${id}`);
    return def;
  };
  const hashesOf = (name: string) =>
    resolveHashes(
      parsePretSha1(read(`${name}.rom.sha1`), `${name}.sha1`),
      parseNoIntroDat(noIntroDat),
      { pret: `pret/pokeruby ${name}.sha1`, noIntro: "excerpt.dat" },
    );

  for (const [id, name] of builds) {
    test(`${id} matches its committed file`, () => {
      const text = read(`${name}.excerpt.sym`);
      const built = renderProfile(
        buildProfile(
          definitionOf(id),
          parseSymFile(text),
          hashesOf(name),
          "unconfirmed",
          parseLocalSymbols(text),
        ),
      );
      const committed = readFileSync(
        join(import.meta.dir, `../../server/src/profile/builtin/${id}.json`),
        "utf8",
      );
      expect(built).toBe(committed);
    });
  }

  test("an anchor symbol with the wrong size fails, so a moved word cannot slip through", () => {
    const text = read("pokeruby.excerpt.sym").replace(
      /^(\w+ l) 000002e0 (atk93_tryKO)$/m,
      "$1 000002e4 $2",
    );
    expect(() =>
      buildProfile(
        definitionOf("ruby-us-1.0"),
        parseSymFile(text),
        hashesOf("pokeruby"),
        "unconfirmed",
        parseLocalSymbols(text),
      ),
    ).toThrow("atk93_tryKO is 0x2e4 bytes, not 0x2e0");
  });

  test("a missing or repeated anchor symbol fails", () => {
    const anchor = { symbol: "atk93_tryKO", size: 0x2e0 };
    expect(() => requireAnchor(new Map(), new Map(), anchor)).toThrow(
      "atk93_tryKO is missing",
    );
    const twice = parseLocalSymbols(
      "08000000 l 000002e0 atk93_tryKO\n08001000 l 000002e0 atk93_tryKO\n",
    );
    expect(() => requireAnchor(new Map(), twice, anchor)).toThrow(
      "appears 2 times",
    );
    const global = new Map([["atk93_tryKO", { address: 1, size: 0x2e0 }]]);
    expect(requireAnchor(global, new Map(), anchor).address).toBe(1);
  });

  test("parseLocalSymbols keeps local symbols only and ignores globals", () => {
    const locals = parseLocalSymbols(
      "08026b78 l 000002e0 atk93_tryKO\n081f8320 g 00001207 gMoveNames\n",
    );
    expect([...locals.keys()]).toEqual(["atk93_tryKO"]);
  });

  test("a hand-written table count needs a size-0 symbol, and a size-0 table needs a count", () => {
    const def = definitionOf("ruby-us-1.0");
    const text = read("pokeruby.excerpt.sym");
    const run = (definition: typeof def, symbols: string) =>
      buildProfile(
        definition,
        parseSymFile(symbols),
        hashesOf("pokeruby"),
        "unconfirmed",
        parseLocalSymbols(symbols),
      );
    expect(() =>
      run(
        {
          ...def,
          trainerTables: {
            ...def.trainerTables,
            money: { symbol: "gTrainerMoney", entrySize: 4 },
          },
        },
        text,
      ),
    ).toThrow("gTrainerMoney has a size of 0");
    expect(() =>
      run(
        def,
        text.replace(/^(\w+ g) 00000000 (gTrainerMoney)$/m, "$1 000000dc $2"),
      ),
    ).toThrow("drop the hand-written count 55");
  });
});
