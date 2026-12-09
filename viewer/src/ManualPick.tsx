import type { StatusResource } from "@pokemon-memory-reader/api/schemas";
import type { ManualPicksBody } from "@pokemon-memory-reader/internal/manual-picks-route";
import { useState } from "react";
import {
  BODY,
  BODY_MUTED,
  BUTTON,
  BUTTON_QUIET,
  CARD,
  FOCUS_RING,
  FORM_GRID,
  HEADLINE,
  INPUT,
  SETTING,
  SETTING_LABEL,
  TOGGLE,
} from "./ui";
import type { Polled } from "./useInternal";

type Candidate = ManualPicksBody["candidates"][number];

const SIGNATURE_TEXT = {
  match: "signature matches",
  mismatch: "signature doesn't match",
  unchecked: "signature not checked",
} as const;

/** What a candidate says about itself in the list: its name, how it matched, and its signature read. */
export function candidateLabel(candidate: Candidate): string {
  const notes = [
    candidate.headerMatch ? "header matches" : null,
    candidate.signature ? SIGNATURE_TEXT[candidate.signature] : null,
  ].filter((note) => note !== null);
  return notes.length > 0
    ? `${candidate.name} (${notes.join(", ")})`
    : candidate.name;
}

/** Why a pick can't be made now, or null when it can (amendment 021, item 8). */
export function pickBlock(status: StatusResource | null): string | null {
  if (status === null || status.rom === null)
    return "Load a game in the emulator to pick a profile for it.";
  if (status.rom.expansion)
    return "This ROM is an expansion hack, which can't be picked a profile.";
  if (status.state === "game" && status.game?.match !== "manual")
    return "The game was matched automatically, and an automatic match can't be overridden.";
  return null;
}

function Candidates({
  body,
  busy,
  onPick,
}: {
  body: ManualPicksBody;
  busy: boolean;
  onPick: (profileId: string, scope: "rom" | "base") => void;
}) {
  const [chosen, setChosen] = useState("");
  const [scope, setScope] = useState<"rom" | "base">("rom");
  const selected = body.candidates.find((c) => c.id === chosen);
  const baseAllowed = selected?.baseEligible === true;
  if (body.candidates.length === 0)
    return (
      <p className={BODY_MUTED}>No profile is a candidate for this ROM.</p>
    );
  return (
    <form
      className={FORM_GRID}
      onSubmit={(event) => {
        event.preventDefault();
        if (selected) onPick(selected.id, baseAllowed ? scope : "rom");
      }}
    >
      <div data-setting="" className={SETTING}>
        <label className={SETTING_LABEL} htmlFor="pick-profile">
          Profile
        </label>
        <select
          id="pick-profile"
          className={INPUT}
          value={chosen}
          onChange={(event) => setChosen(event.target.value)}
        >
          <option value="">Choose a profile</option>
          {body.candidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidateLabel(candidate)}
            </option>
          ))}
        </select>
      </div>
      {baseAllowed ? (
        <fieldset data-setting="" className={SETTING}>
          <legend className={SETTING_LABEL}>Remember it for</legend>
          <label className={TOGGLE}>
            <input
              type="radio"
              className={FOCUS_RING}
              name="pick-scope"
              checked={scope === "rom"}
              onChange={() => setScope("rom")}
            />
            This ROM only
          </label>
          <label className={TOGGLE}>
            <input
              type="radio"
              className={FOCUS_RING}
              name="pick-scope"
              checked={scope === "base"}
              onChange={() => setScope("base")}
            />
            Any ROM built from this base game, such as a randomizer seed
          </label>
        </fieldset>
      ) : null}
      <button type="submit" className={BUTTON} disabled={busy || !selected}>
        Use this profile
      </button>
    </form>
  );
}

/**
 * The manual ROM pick (spec §11.2, amendment 021, item 8). It lists candidates while the ROM is
 * unidentified or manually matched, and forgets a pick that applied. `picks` is null when no pick
 * is possible, so nothing was requested.
 */
export function ManualPickSection({
  status,
  picks,
  busy,
  onPick,
  onForget,
}: {
  status: StatusResource | null;
  picks: Polled<ManualPicksBody> | null;
  busy: boolean;
  onPick: (profileId: string, scope: "rom" | "base") => void;
  onForget: () => void;
}) {
  const block = pickBlock(status);
  const manual = status?.state === "game" && status.game?.match === "manual";
  return (
    <section className={CARD} aria-labelledby="set-pick">
      <h3 className={HEADLINE} id="set-pick">
        Game profile
      </h3>
      {manual ? (
        <div className="mb-4">
          <p className={BODY}>
            Using {status?.game?.name} because you picked it.
          </p>
          <button
            type="button"
            className={BUTTON_QUIET}
            disabled={busy}
            onClick={onForget}
          >
            Forget this pick
          </button>
        </div>
      ) : null}
      {block !== null ? (
        <p className={BODY_MUTED}>{block}</p>
      ) : picks === null ? null : picks.kind === "loading" ? (
        <p className={BODY_MUTED}>Reading the candidate profiles.</p>
      ) : picks.kind === "unavailable" ? (
        <p className={BODY_MUTED} role="alert">
          The candidate profiles can't be read right now. {picks.message}
        </p>
      ) : (
        <Candidates body={picks.value} busy={busy} onPick={onPick} />
      )}
    </section>
  );
}
