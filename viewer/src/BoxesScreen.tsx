import type { Box, Boxes } from "@pokemon-memory-reader/api/schemas";
import { useState } from "react";
import { SpeciesArt } from "./Art";
import {
  boxName,
  gridColumns,
  hasStaleBoxes,
  monAt,
  pickBox,
  slotKind,
} from "./boxes";
import { cardTitle, orDash } from "./display";
import { PartyCard } from "./PartyScreen";
import {
  BODY_MUTED,
  CAPTION_MUTED,
  CARD,
  FOOTNOTE,
  FOOTNOTE_MUTED,
  HEADLINE,
  MUTED,
  PARTY_GRID,
  READABLE,
  SELECT_BASE,
  SUBHEADLINE,
  TITLE,
} from "./ui";
import type { Loaded } from "./useResource";

function Heading() {
  return (
    <h2 id="boxes-title" className={TITLE}>
      Boxes
    </h2>
  );
}

function Note({ children }: { children: string }) {
  return (
    <p className={`mx-0 mt-2 mb-0 ${READABLE} ${FOOTNOTE_MUTED}`}>{children}</p>
  );
}

/** What an unreadable box says depends on why it can't be read in that generation (spec §7.9). */
function unreadableNote(stale: boolean): string {
  return stale
    ? "This box can't be read. Without save RAM access only the box the game has open can be read."
    : "This box can't be read. The game's PC storage couldn't be decoded.";
}

const SLOT = "flex min-h-15 min-w-0 rounded-[8px]";

export function BoxGrid({
  box,
  selected,
  onSelect,
}: {
  box: Box;
  selected: number | null;
  onSelect?: (slot: number) => void;
}) {
  return (
    <ul
      data-box-grid=""
      className="mx-0 mt-4 mb-0 grid list-none gap-2 p-0"
      style={{ gridTemplateColumns: `repeat(${gridColumns(box)}, 1fr)` }}
    >
      {box.slots.map((_, slot) => {
        const kind = slotKind(box, slot);
        const mon = monAt(box, slot);
        const number = slot + 1;
        if (mon === null) {
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: slots are positional
              key={slot}
              data-box-slot={kind === "corrupt" ? "corrupt" : "empty"}
              className={`${SLOT} items-center justify-center p-2 text-center ${
                kind === "corrupt"
                  ? "border-2 border-red text-red"
                  : `border border-separator border-dashed ${MUTED}`
              }`}
            >
              <span className={FOOTNOTE}>
                {kind === "corrupt" ? `Slot ${number}: corrupt` : "Empty"}
              </span>
            </li>
          );
        }
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: slots are positional
          <li key={slot} className={`${SLOT} bg-surface`}>
            <button
              type="button"
              className={`flex min-h-15 min-w-0 flex-1 cursor-pointer flex-col gap-0.5 rounded-[8px] border-2 bg-transparent p-2 text-left text-label [font:inherit] ${selected === slot ? "border-blue" : "border-transparent"}`}
              aria-pressed={selected === slot}
              aria-label={`Slot ${number}: ${cardTitle(mon)}, level ${orDash(mon.level)}`}
              onClick={() => onSelect?.(slot)}
            >
              <SpeciesArt
                className="self-start"
                variant="menu"
                id={mon.species.id}
                name={mon.species.name}
                type={mon.types?.[0] ?? null}
                egg={mon.isEgg}
              />
              <span className={`${FOOTNOTE} wrap-anywhere`}>
                {cardTitle(mon)}
              </span>
              <span className={`${CAPTION_MUTED} tabular-nums`}>
                Lv. {orDash(mon.level)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The Boxes screen: a selector and a grid for the chosen box, with the clicked mon's card below
 * (spec §11.5). `initial` sets the starting selection, which tests use because a static render
 * has no clicks.
 */
export function BoxesScreen({
  boxes,
  generation,
  initial,
}: {
  boxes: Loaded<Boxes>;
  generation?: number;
  initial?: { box: number; slot?: number };
}) {
  const [chosen, setChosen] = useState<number | null>(initial?.box ?? null);
  const [picked, setPicked] = useState<{ box: number; slot: number } | null>(
    initial?.slot === undefined
      ? null
      : { box: initial.box, slot: initial.slot },
  );
  if (boxes.kind === "loading") {
    return (
      <section aria-labelledby="boxes-title">
        <Heading />
        <p className={BODY_MUTED}>Reading the boxes…</p>
      </section>
    );
  }
  if (boxes.kind === "unavailable") {
    return (
      <section aria-labelledby="boxes-title">
        <Heading />
        <p className={BODY_MUTED}>
          The boxes can't be read right now. They appear as soon as the game
          provides them.
        </p>
      </section>
    );
  }
  const stale = hasStaleBoxes(generation);
  const box = pickBox(boxes.value, chosen);
  if (box === null) {
    return (
      <section aria-labelledby="boxes-title">
        <Heading />
        <p className={BODY_MUTED}>The game reports no boxes.</p>
      </section>
    );
  }
  const slot = picked?.box === box.index ? picked.slot : null;
  const mon = slot === null ? null : monAt(box, slot);
  return (
    <section aria-labelledby="boxes-title">
      <Heading />
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className={SUBHEADLINE} htmlFor="box-select">
          Box
        </label>
        <select
          id="box-select"
          className={`${SELECT_BASE} bg-surface`}
          value={box.index}
          onChange={(event) => setChosen(Number(event.target.value))}
        >
          {boxes.value.boxes.map((b) => (
            <option key={b.index} value={b.index}>
              {boxName(b)}
              {b.index === boxes.value.currentBox ? " (current)" : ""}
              {b.readable ? "" : " (unreadable)"}
            </option>
          ))}
        </select>
        {box.wallpaper === null ? null : (
          <span className={FOOTNOTE_MUTED}>Wallpaper {box.wallpaper}</span>
        )}
      </div>
      {stale ? (
        <Note>
          Boxes other than the current one are only as fresh as the last in-game
          save or box switch.
        </Note>
      ) : null}
      {box.readable ? (
        <>
          <BoxGrid
            box={box}
            selected={slot}
            onSelect={(index) => setPicked({ box: box.index, slot: index })}
          />
          {box.corruptSlots.length > 0 ? (
            <Note>
              {`${box.corruptSlots.length} slot${box.corruptSlots.length === 1 ? "" : "s"} could not be read and ${box.corruptSlots.length === 1 ? "is" : "are"} marked corrupt, which is not the same as empty.`}
            </Note>
          ) : null}
        </>
      ) : (
        <p className={`${CARD} mx-0 mt-4 mb-4 ${READABLE}`}>
          {unreadableNote(stale)}
        </p>
      )}
      {mon === null ? null : (
        <div className={`mt-6 ${READABLE}`}>
          <h3 className={HEADLINE}>
            {boxName(box)}, slot {(slot ?? 0) + 1}
          </h3>
          <ul className={PARTY_GRID}>
            <PartyCard mon={mon} />
          </ul>
        </div>
      )}
    </section>
  );
}
