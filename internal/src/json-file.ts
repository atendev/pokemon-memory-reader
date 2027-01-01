/** Parses the text of a JSON file a user may have edited. Some Windows editors start it with a byte order mark, which `JSON.parse` refuses. */
export function parseJsonFile(text: string): unknown {
  return JSON.parse(text.replace(/^\uFEFF/, ""));
}
