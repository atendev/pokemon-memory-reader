import { expect, spyOn, test } from "bun:test";
import { consoleLog } from "../../src/log";

/** The one line a call prints to stderr. */
function printed(call: (log: ReturnType<typeof consoleLog>) => void): string {
  const spy = spyOn(console, "error").mockImplementation(() => {});
  try {
    call(consoleLog(false));
    expect(spy).toHaveBeenCalledTimes(1);
    return String(spy.mock.calls[0]?.[0]);
  } finally {
    spy.mockRestore();
  }
}

// An emulator bridge picks these texts, and a terminal acts on control characters.
test("control characters in a message are printed as text", () => {
  expect(
    printed((log) =>
      log.warn(
        "the bridge sent \u001b]52;c;aGk=\u0007\n[info] forged \u009b2J",
      ),
    ),
  ).toBe(
    "[warn] the bridge sent \\u001b]52;c;aGk=\\u0007\\u000a[info] forged \\u009b2J",
  );
});

test("control characters in fields and errors are printed as text", () => {
  expect(
    printed((log) =>
      log.info("game message", {
        romName: "A\u009bB",
        error: new Error("one\ntwo"),
      }),
    ),
  ).toBe('[info] game message (romName="A\\u009bB", error=one\\u000atwo)');
});

test("other text is printed as it is", () => {
  expect(printed((log) => log.info("Pokémon é ♀ 😀"))).toBe(
    "[info] Pokémon é ♀ 😀",
  );
});
