import { describe, expect, test } from "bun:test";
import { findExpansion } from "../../src/identify/header";
import { romHeaderBytes } from "./encode";

describe("the RHHEXP scan", () => {
  test.each([0x100, 0x204, 0x400])("finds a block at %d", (at) => {
    expect(findExpansion(romHeaderBytes(at))).toEqual({
      version: "1.9.2",
      tagged: true,
    });
  });

  test("finds nothing in a plain ROM or at an odd address", () => {
    expect(findExpansion(romHeaderBytes(null))).toBeNull();
    expect(findExpansion(romHeaderBytes(0x201))).toBeNull();
  });

  test("finds nothing past the window", () => {
    expect(findExpansion(romHeaderBytes(0x200).subarray(0, 0x1d))).toBeNull();
  });
});
