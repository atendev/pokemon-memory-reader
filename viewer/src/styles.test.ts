import { describe, expect, test } from "bun:test";

describe("the stylesheet", () => {
  // Preflight is off, so nothing else sets the dark page, its type or border-box sizing.
  test("keeps the viewer's own reset in the base layer", async () => {
    const css = await Bun.file(new URL("./styles.css", import.meta.url)).text();
    const base = css.slice(css.indexOf("@layer base {"));
    expect(base).toContain("color-scheme: dark;");
    expect(base).toContain("box-sizing: border-box;");
    expect(base).toMatch(/body \{[^}]*margin: 0;/);
    expect(base).toMatch(/body \{[^}]*background: var\(--color-bg\);/);
  });
});
