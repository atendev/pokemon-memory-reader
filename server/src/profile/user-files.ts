/** Reads the profiles a user puts into `<data folder>/profiles/` (spec §5.2). */
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { parseJsonFile } from "@pokemon-memory-reader/internal/json-file";
import type { Log } from "../log";
import type { LoadInput } from "./registry";

/** The largest built-in profile is under 10 KB. */
const MAX_PROFILE_BYTES = 1_000_000;

type UserFile = LoadInput["user"][number];

/** The file's JSON, or why it can't be used. */
async function readProfile(
  path: string,
): Promise<{ readonly json: unknown } | { readonly problem: string }> {
  let text: string;
  try {
    // Checked before the read, because a named pipe never answers and a link to a device never ends.
    const info = await stat(path);
    if (!info.isFile()) return { problem: "is not a file" };
    if (info.size > MAX_PROFILE_BYTES)
      return { problem: `is larger than ${MAX_PROFILE_BYTES} bytes` };
    text = await readFile(path, "utf8");
  } catch (error) {
    return { problem: `could not be read (${(error as Error).message})` };
  }
  try {
    return { json: parseJsonFile(text) };
  } catch (error) {
    return { problem: `is not valid JSON (${(error as Error).message})` };
  }
}

/** Every `.json` file in the folder, in name order. A file that can't be used is a warning. */
export async function readUserProfiles(
  folder: string,
  log: Log,
): Promise<UserFile[]> {
  let names: string[];
  try {
    names = await readdir(folder);
  } catch (error) {
    log.warn(`could not read the profiles folder ${folder}`, { error });
    return [];
  }
  const files: UserFile[] = [];
  for (const name of names.sort()) {
    // macOS writes a `._name.json` beside each file on drives that can't hold its metadata.
    if (!/^[^.].*\.json$/i.test(name)) continue;
    const path = join(folder, name);
    const read = await readProfile(path);
    if ("problem" in read) log.warn(`profile ${path} ${read.problem}`);
    else files.push({ path, json: read.json });
  }
  return files;
}
