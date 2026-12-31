import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { OpponentPartyView } from "./BattleScreen";
import { BoxesScreen } from "./BoxesScreen";
import {
  readShowEggSpecies,
  SHOW_EGG_SPECIES_KEY,
  writeShowEggSpecies,
} from "./eggs";
import { PartyCard, PartyScreen } from "./PartyScreen";
import { activeBattle, mon, opponentMon } from "./testing";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

/** Renders as a browser with these saved values, since a static render has no `window` of its own. */
function withSaved(
  saved: Record<string, string>,
  render: () => string,
): string {
  const before = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: fakeStorage(saved),
      location: { search: "", hash: "" },
    },
  });
  try {
    return render();
  } finally {
    if (before) Object.defineProperty(globalThis, "window", before);
    else Reflect.deleteProperty(globalThis, "window");
  }
}

const ON = { [SHOW_EGG_SPECIES_KEY]: "1" };

const EGG = {
  isEgg: true,
  species: { id: 175, dex: 175, name: "Togepi" },
  types: ["fairy" as const],
  ability: { id: 32, name: "Serene Grace" },
};

const screens: Record<string, () => string> = {
  party: () =>
    renderToStaticMarkup(
      <PartyScreen party={{ kind: "ready", value: { pokemon: [mon(EGG)] } }} />,
    ),
  boxes: () =>
    renderToStaticMarkup(
      <BoxesScreen
        boxes={{
          kind: "ready",
          value: {
            currentBox: 0,
            boxes: [
              {
                index: 0,
                name: "BOX1",
                wallpaper: null,
                readable: true,
                corruptSlots: [],
                slots: [mon(EGG)],
              },
            ],
          },
        }}
        initial={{ box: 0, slot: 0 }}
      />,
    ),
  "opponent party": () =>
    renderToStaticMarkup(
      <OpponentPartyView
        battle={activeBattle({
          opponent: { active: [], trainers: [], party: [opponentMon(EGG)] },
        })}
        show
        overridden={false}
        onChange={() => {}}
      />,
    ),
};

describe("the saved egg species setting", () => {
  test("is off with nothing saved, no storage or an unknown value", () => {
    expect(readShowEggSpecies(fakeStorage())).toBe(false);
    expect(readShowEggSpecies(null)).toBe(false);
    expect(
      readShowEggSpecies(fakeStorage({ [SHOW_EGG_SPECIES_KEY]: "yes" })),
    ).toBe(false);
  });

  test("round-trips on and off", () => {
    const storage = fakeStorage();
    writeShowEggSpecies(storage, true);
    expect(readShowEggSpecies(storage)).toBe(true);
    writeShowEggSpecies(storage, false);
    expect(readShowEggSpecies(storage)).toBe(false);
  });

  test("a storage that throws doesn't break reading or writing", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readShowEggSpecies(broken)).toBe(false);
    expect(() => writeShowEggSpecies(broken, true)).not.toThrow();
  });
});

describe("an egg with the setting off", () => {
  for (const [screen, render] of Object.entries(screens)) {
    test(`is never named, tinted or given an ability on ${screen}`, () => {
      const html = withSaved({}, render);
      expect(html).toContain("Egg");
      expect(html).not.toContain("Togepi");
      expect(html).not.toContain("Serene Grace");
      expect(html).not.toContain("#ff9ec4");
    });
  }
});

describe("an egg with the setting on", () => {
  for (const [screen, render] of Object.entries(screens)) {
    test(`still shows as an egg on ${screen}, with the species too`, () => {
      const html = withSaved(ON, render);
      expect(html).toContain(">Egg<");
      expect(html).toContain("Togepi");
    });
  }

  test("shows the ability on the card", () => {
    const html = withSaved(ON, () =>
      renderToStaticMarkup(
        <ul>
          <PartyCard mon={mon(EGG)} />
        </ul>,
      ),
    );
    expect(html).toContain("Serene Grace");
  });
});
