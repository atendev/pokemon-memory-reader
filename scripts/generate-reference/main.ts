import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildReference, renderReference, type Source } from "./build";
import { decodeSource } from "./c";
import { sources } from "./definition";
import { extract, type Files } from "./extract";
import { buildGbReference, type GbSource, renderGbReference } from "./gb-build";
import { gen1Sources } from "./gb-definition";

const OUT = join(import.meta.dir, "../../server/src/reference/data");

async function fetchText(
  repo: string,
  ref: string,
  file: string,
): Promise<string> {
  const url = `https://raw.githubusercontent.com/${repo}/${ref}/${file}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return decodeSource(new Uint8Array(await response.arrayBuffer()));
}

async function fetchFiles<Role extends string>({
  repo,
  commit,
  files,
}: {
  readonly repo: string;
  readonly commit: string;
  readonly files: Readonly<Record<Role, string>>;
}): Promise<Record<Role, string>> {
  return Object.fromEntries(
    await Promise.all(
      Object.entries<string>(files).map(
        async ([role, path]) =>
          [role, await fetchText(repo, commit, path)] as const,
      ),
    ),
  ) as Record<Role, string>;
}

// Fetch and build everything first so a failed fetch or a disagreement never leaves the committed output half written.
const read: Source[] = [];
for (const definition of sources) {
  const files: Files = await fetchFiles(definition);
  read.push({
    repo: definition.repo,
    artKey: definition.artKey,
    commit: definition.commit,
    files: [...new Set(Object.values(definition.files))].sort(),
    extracted: extract(definition.layout, files),
  });
}
const gen1: GbSource[] = [];
for (const definition of gen1Sources) {
  gen1.push({
    repo: definition.repo,
    artKey: definition.artKey,
    commit: definition.commit,
    files: Object.values(definition.files).sort(),
    text: await fetchFiles(definition),
  });
}

await mkdir(OUT, { recursive: true });
const gen1Text = renderGbReference(buildGbReference(gen1));
const gen3Text = renderReference(buildReference(read));
await writeFile(join(OUT, "gen1-en.json"), gen1Text);
await writeFile(join(OUT, "gen3-en.json"), gen3Text);
