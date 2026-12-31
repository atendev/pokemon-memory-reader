import type { Party, Pokemon } from "@pokemon-memory-reader/api/schemas";
import { ItemArt, SpeciesArt } from "./Art";
import {
  cardTitle,
  type HpFields,
  hpPercent,
  hpTone,
  orDash,
  partySlots,
  refName,
  speciesName,
} from "./display";
import { useShowEggSpecies } from "./eggs";
import {
  BODY_MUTED,
  CAPTION,
  FACT,
  FACT_LABEL,
  FACT_VALUE,
  FACTS,
  FOOTNOTE_MUTED,
  HEADLINE,
  MON_CARD,
  MON_NAMES,
  MON_TITLE,
  PARTY_GRID,
  SPLIT_ROW,
  SUBHEADLINE_MUTED,
  TITLE,
} from "./ui";
import type { Loaded } from "./useResource";

const HP_TONE = {
  high: "bg-green",
  mid: "bg-orange",
  low: "bg-red",
  none: "bg-gray",
};

export function HpBar({ mon }: { mon: HpFields }) {
  const percent = hpPercent(mon);
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-2 flex-1 overflow-hidden rounded-[4px] bg-surface-2"
        role="progressbar"
        aria-label="HP"
        aria-valuemin={0}
        aria-valuemax={mon.maxHp ?? undefined}
        aria-valuenow={mon.hp ?? undefined}
      >
        <div
          className={`h-full rounded-[4px] motion-safe:transition-[width] motion-safe:duration-250 motion-safe:ease-[cubic-bezier(0.2,0.9,0.3,1)] ${HP_TONE[hpTone(mon)]}`}
          style={{ width: `${percent ?? 0}%` }}
        />
      </div>
      <span className={`${CAPTION} tabular-nums`}>
        {orDash(mon.hp)} / {orDash(mon.maxHp)}
      </span>
    </div>
  );
}

export function PartyCard({
  mon,
  showEggSpecies = false,
}: {
  mon: Pokemon;
  showEggSpecies?: boolean;
}) {
  const title = cardTitle(mon);
  const secret = mon.isEgg && !showEggSpecies;
  const showSpecies = mon.isEgg ? showEggSpecies : mon.nickname !== null;
  return (
    <li data-card="mon" className={MON_CARD}>
      <div className={SPLIT_ROW}>
        <SpeciesArt
          className="self-center"
          variant="sprite"
          id={mon.species.id}
          name={mon.species.name}
          type={mon.types?.[0] ?? null}
          shiny={mon.shiny}
          egg={mon.isEgg}
        />
        <div className={MON_NAMES}>
          <h3 className={`${HEADLINE} ${MON_TITLE}`}>{title}</h3>
          {showSpecies ? (
            <p className={SUBHEADLINE_MUTED}>{speciesName(mon)}</p>
          ) : null}
        </div>
        <span className={`${FOOTNOTE_MUTED} tabular-nums`}>
          Lv. {orDash(mon.level)}
        </span>
      </div>
      <HpBar mon={mon} />
      <dl className={FACTS}>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Item</dt>
          <dd className={FACT_VALUE}>
            {mon.heldItem ? (
              <ItemArt id={mon.heldItem.id} name={mon.heldItem.name} />
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Ability</dt>
          <dd className={FACT_VALUE}>
            {mon.ability && !secret ? refName(mon.ability) : "—"}
          </dd>
        </div>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Status</dt>
          <dd className={FACT_VALUE}>{mon.status ?? "—"}</dd>
        </div>
      </dl>
    </li>
  );
}

function EmptySlot({ slot }: { slot: number }) {
  return (
    <li
      data-slot="empty"
      className="flex min-h-22 items-center justify-center rounded-[12px] border border-separator border-dashed bg-transparent p-4"
    >
      <span className={FOOTNOTE_MUTED}>Slot {slot}: empty</span>
    </li>
  );
}

export function PartyScreen({ party }: { party: Loaded<Party> }) {
  const [showEggSpecies] = useShowEggSpecies();
  if (party.kind === "loading") {
    return (
      <section aria-labelledby="party-title">
        <h2 id="party-title" className={TITLE}>
          Party
        </h2>
        <p className={BODY_MUTED}>Reading the party…</p>
      </section>
    );
  }
  if (party.kind === "unavailable") {
    return (
      <section aria-labelledby="party-title">
        <h2 id="party-title" className={TITLE}>
          Party
        </h2>
        <p className={BODY_MUTED}>
          The party can't be read right now. It appears as soon as the game
          provides it.
        </p>
      </section>
    );
  }
  return (
    <section aria-labelledby="party-title">
      <h2 id="party-title" className={TITLE}>
        Party
      </h2>
      <ul className={PARTY_GRID}>
        {partySlots(party.value.pokemon).map((mon, index) =>
          mon === null ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: slots are positional
            <EmptySlot key={index} slot={index + 1} />
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: slots are positional
            <PartyCard key={index} mon={mon} showEggSpecies={showEggSpecies} />
          ),
        )}
      </ul>
    </section>
  );
}
