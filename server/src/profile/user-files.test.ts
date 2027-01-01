import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { silentLog } from "../log";
import { readUserProfiles } from "./user-files";

let root: string;
let warnings: string[];
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "pmr-profiles-"));
  warnings = [];
});
afterEach(() => rm(root, { recursive: true, force: true }));

const read = () =>
  readUserProfiles(root, {
    ...silentLog,
    warn: (message) => void warnings.push(message),
  });

test("every JSON file in the folder is read, in name order", async () => {
  await writeFile(join(root, "b.json"), '{"id":"b"}');
  // Windows editors write a byte order mark, and a file may be linked in from elsewhere.
  await writeFile(join(root, "a.JSON"), '\uFEFF{"id":"a"}');
  await symlink(join(root, "b.json"), join(root, "c.json"));
  await writeFile(join(root, "notes.txt"), "not a profile");
  // macOS leaves one of these beside each file on some drives.
  await writeFile(join(root, "._b.json"), "\0\0");
  expect(await read()).toEqual([
    { path: join(root, "a.JSON"), json: { id: "a" } },
    { path: join(root, "b.json"), json: { id: "b" } },
    { path: join(root, "c.json"), json: { id: "b" } },
  ]);
  expect(warnings).toEqual([]);
});

test("a file that can't be used is named in a warning and the rest load", async () => {
  await writeFile(join(root, "broken.json"), "{ nope");
  await mkdir(join(root, "folder.json"));
  await writeFile(join(root, "good.json"), "{}");
  await symlink(join(root, "gone"), join(root, "lost.json"));
  await writeFile(join(root, "huge.json"), " ".repeat(1_000_001));
  expect((await read()).map((file) => file.path)).toEqual([
    join(root, "good.json"),
  ]);
  expect(warnings).toHaveLength(4);
  for (const [i, [name, why]] of [
    ["broken.json", "not valid JSON"],
    ["folder.json", "not a file"],
    ["huge.json", "larger than"],
    ["lost.json", "could not be read"],
  ].entries()) {
    expect(warnings[i]).toContain(join(root, name as string));
    expect(warnings[i]).toContain(why as string);
  }
});

test("a folder that can't be read is a warning", async () => {
  await rm(root, { recursive: true });
  expect(await read()).toEqual([]);
  expect(warnings[0]).toContain(root);
});
