import type { StatusResource } from "@pokemon-memory-reader/api/schemas";
import {
  identificationNotes,
  missingFieldNotes,
  romAccessNotes,
} from "./notes";
import { FOOTNOTE, MUTED } from "./ui";

/** The notes about how sure identification is and which fields the profile can't read. Shows nothing when there are none. */
export function IdentificationNotes({
  game,
  rom = null,
}: {
  game: StatusResource["game"] | undefined;
  rom?: StatusResource["rom"];
}) {
  if (!game) return null;
  const notes = [
    ...identificationNotes(game),
    ...missingFieldNotes(game),
    ...romAccessNotes(rom),
  ];
  if (notes.length === 0) return null;
  return (
    <ul
      className="mx-0 mt-0 mb-3 list-none p-0"
      aria-label="Identification notes"
    >
      {notes.map((note) => (
        <li
          key={note.text}
          data-note={note.kind}
          className={`${FOOTNOTE} ${note.kind === "warning" ? "text-orange" : MUTED}`}
        >
          {note.text}
        </li>
      ))}
    </ul>
  );
}
