import type { Bag, Player, Pocket } from "@pokemon-memory-reader/api/schemas";
import type { ReactNode } from "react";
import { ItemArt } from "./Art";
import {
  areaName,
  badgeName,
  badgeRowLabel,
  badgeRows,
  formatId,
  formatMoney,
  formatPlayTime,
  mapLabel,
  obtainedCount,
  pocketFill,
  pocketLabel,
} from "./trainer";
import {
  BODY_MUTED,
  CAPTION,
  CAPTION_MUTED,
  CARD,
  FOOTNOTE_MUTED,
  HEADLINE,
  HEADLINE_TYPE,
  MUTED,
  READABLE,
  SPLIT_ROW,
  SUBHEADLINE,
  TITLE,
} from "./ui";
import type { Loaded } from "./useResource";

const BADGES = "mx-0 mt-6 mb-0 flex flex-wrap gap-2";
const BADGE =
  "flex min-h-15 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[8px] bg-surface-2 p-1 text-center wrap-anywhere";

function Heading() {
  return (
    <h2 id="trainer-title" className={TITLE}>
      Trainer &amp; bag
    </h2>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className={`m-0 ${FOOTNOTE_MUTED}`}>{label}</dt>
      <dd className="m-0 tabular-nums">{children}</dd>
    </div>
  );
}

function Badges({ badges }: { badges: Player["badges"] }) {
  const rows = badgeRows(badges);
  return (
    <div className={BADGES}>
      <h4 className={SUBHEADLINE}>
        Badges{" "}
        <span className={`${MUTED} tabular-nums`}>
          {obtainedCount(badges)} of {badges.length}
        </span>
      </h4>
      {rows.map((row, index) => {
        const label = badgeRowLabel(badges.length, index);
        return (
          <div key={row[0]?.id ?? index} className="mt-2">
            {label === null ? null : (
              <p className={`mx-0 mt-0 mb-1 ${CAPTION_MUTED}`}>{label}</p>
            )}
            <ul
              data-badge-row=""
              className="m-0 grid list-none grid-cols-8 gap-2 p-0 tiny:grid-cols-4"
            >
              {row.map((badge) => (
                <li
                  key={badge.id}
                  data-badge={badge.obtained ? "obtained" : "missing"}
                  className={
                    badge.obtained
                      ? `${BADGE} border-2 border-green`
                      : `${BADGE} border border-separator border-dashed ${MUTED}`
                  }
                >
                  <span className={CAPTION}>{badgeName(badge)}</span>
                  <span className={`${CAPTION} ${MUTED}`}>
                    {badge.obtained ? "Obtained" : "Not yet"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/**
 * The name and secret ID are hidden when they are null or empty rather than shown as text. Gen 1-2
 * have no secret ID, and a hack profile can fail to read a name.
 */
function PlayerCard({ player }: { player: Player }) {
  const name: string | null | undefined = player.name;
  const secretId: number | null | undefined = player.secretId;
  const area = areaName(player.location);
  return (
    <div className={`${CARD} ${READABLE}`}>
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
        {name ? <Field label="Name">{name}</Field> : null}
        <Field label="Trainer ID">{formatId(player.trainerId)}</Field>
        {secretId === null || secretId === undefined ? null : (
          <Field label="Secret ID">{formatId(secretId)}</Field>
        )}
        <Field label="Money">{formatMoney(player.money)}</Field>
        <Field label="Play time">{formatPlayTime(player.playTime)}</Field>
        <Field label="Location">
          {area ?? "Unknown area"}
          <span className={`block ${FOOTNOTE_MUTED}`}>
            {`${mapLabel(player.location)} · x ${player.location.x}, y ${player.location.y}`}
          </span>
        </Field>
      </dl>
      <Badges badges={player.badges} />
    </div>
  );
}

function PocketCard({ pocket }: { pocket: Pocket }) {
  const fill = pocketFill(pocket);
  return (
    <li
      data-pocket={fill}
      className={`${CARD} ${fill === "full" ? "border-2 border-orange" : ""} ${fill === "empty" ? "mt-2" : ""}`}
    >
      <div className={SPLIT_ROW}>
        <h4 className={HEADLINE}>{pocketLabel(pocket.id)}</h4>
        <span className={`${FOOTNOTE_MUTED} tabular-nums`}>
          {pocket.items.length} / {pocket.capacity}
          {fill === "full" ? " · Full" : ""}
        </span>
      </div>
      {fill === "empty" ? (
        <p className={`mx-0 mt-2 mb-0 ${MUTED}`}>Empty</p>
      ) : (
        <ul className="mx-0 mt-2 mb-0 list-none p-0">
          {pocket.items.map((entry, slot) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: slots are positional and an item can sit in two stacks
              key={slot}
              className="flex justify-between gap-4 border-t border-separator px-0 py-1"
            >
              <span className="m-0 min-w-0 wrap-anywhere">
                <ItemArt id={entry.item.id} name={entry.item.name} />
              </span>
              <span className={`${BODY_MUTED} tabular-nums`}>
                ×{entry.quantity}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function PlayerSection({ player }: { player: Loaded<Player> }) {
  if (player.kind === "loading") {
    return <p className={BODY_MUTED}>Reading the trainer…</p>;
  }
  if (player.kind === "unavailable") {
    return (
      <p className={BODY_MUTED}>
        The trainer can't be read right now. It appears as soon as the game
        provides it.
      </p>
    );
  }
  return <PlayerCard player={player.value} />;
}

function BagSection({ bag }: { bag: Loaded<Bag> }) {
  if (bag.kind === "loading") {
    return <p className={BODY_MUTED}>Reading the bag…</p>;
  }
  if (bag.kind === "unavailable") {
    return (
      <p className={BODY_MUTED}>
        The bag can't be read right now. It appears as soon as the game provides
        it.
      </p>
    );
  }
  if (bag.value.pockets.length === 0) {
    return <p className={BODY_MUTED}>The game reports no bag pockets.</p>;
  }
  return (
    <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 p-0">
      {bag.value.pockets.map((pocket) => (
        <PocketCard key={pocket.id} pocket={pocket} />
      ))}
    </ul>
  );
}

/**
 * The Trainer & bag screen (spec §11.6): the player's details and badges, then each bag pocket
 * with its fill and stacks. The two resources load on their own, so one failing leaves the other
 * showing. Each item shows its icon beside its name when the icon system has one.
 */
export function TrainerScreen({
  player,
  bag,
}: {
  player: Loaded<Player>;
  bag: Loaded<Bag>;
}) {
  return (
    <section aria-labelledby="trainer-title">
      <Heading />
      <h3 className={`mx-0 mt-6 mb-2 ${HEADLINE_TYPE}`}>Trainer</h3>
      <PlayerSection player={player} />
      <h3 className={`mx-0 mt-6 mb-2 ${HEADLINE_TYPE}`}>Bag</h3>
      <BagSection bag={bag} />
    </section>
  );
}
