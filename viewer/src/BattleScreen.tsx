import type {
  ActiveBattle,
  Battle,
  Battler,
  OpponentMon,
  Trainer,
  Type,
} from "@pokemon-memory-reader/api/schemas";
import { ItemArt, SpeciesArt, TypeArt } from "./Art";
import {
  fieldBadges,
  lastBattleSummary,
  partyOf,
  pokemonLeft,
  trainerTitle,
  useShowUnrevealed,
} from "./battle";
import { cardTitle, orDash, refName, speciesName } from "./display";
import { useShowEggSpecies } from "./eggs";
import { HpBar } from "./PartyScreen";
import {
  BODY_MUTED,
  CAPTION_MUTED,
  CARD,
  FACT,
  FACT_LABEL,
  FACT_VALUE,
  FACTS,
  FOCUS_RING,
  FOOTNOTE,
  FOOTNOTE_MUTED,
  HEADLINE,
  HEADLINE_TYPE,
  MON_CARD,
  MON_NAMES,
  MON_TITLE,
  MUTED,
  PLAIN_LIST,
  READABLE,
  SPLIT_ROW,
  SUBHEADLINE_MUTED,
  TITLE,
  TOGGLE,
  VISUALLY_HIDDEN,
} from "./ui";
import type { Loaded } from "./useResource";

function Title({ children }: { children: string }) {
  return (
    <h2 id="battle-title" className={TITLE}>
      {children}
    </h2>
  );
}

function Types({ types }: { types: readonly Type[] | null }) {
  if (types === null || types.length === 0) return <span>—</span>;
  return (
    <span className="inline-flex flex-wrap gap-2">
      {types.map((type) => (
        <TypeArt key={type} type={type} />
      ))}
    </span>
  );
}

const STAGES = ["atk", "def", "spa", "spd", "spe", "acc", "eva"] as const;
const STATS = ["hp", "atk", "def", "spa", "spd", "spe"] as const;

const BATTLE_BADGES = "m-0 flex flex-wrap gap-2";
const BATTLE_BADGE = `rounded-[8px] bg-surface-2 px-2 py-1 wrap-anywhere ${FOOTNOTE}`;

function BattlerCard({ battler, full }: { battler: Battler; full: boolean }) {
  const stages = STAGES.filter((key) => battler.statStages[key] !== 0);
  return (
    <li data-battler="shown" className={MON_CARD}>
      <div className={SPLIT_ROW}>
        <SpeciesArt
          className="self-center"
          variant="sprite"
          id={battler.species.id}
          name={battler.species.name}
          type={battler.types?.[0] ?? null}
        />
        <div className={MON_NAMES}>
          <h4 className={`${HEADLINE} ${MON_TITLE}`}>
            {refName(battler.species)}
          </h4>
          {battler.owner === "partner" ? (
            <p className={SUBHEADLINE_MUTED}>Partner</p>
          ) : null}
        </div>
        <span className={`${FOOTNOTE_MUTED} tabular-nums`}>
          Lv. {battler.level}
        </span>
      </div>
      <HpBar mon={battler} />
      <dl className={FACTS}>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Types</dt>
          <dd className={FACT_VALUE}>
            <Types types={battler.types} />
          </dd>
        </div>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Status</dt>
          <dd className={FACT_VALUE}>{battler.status ?? "—"}</dd>
        </div>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Item</dt>
          <dd className={FACT_VALUE}>
            {battler.heldItem ? (
              <ItemArt id={battler.heldItem.id} name={battler.heldItem.name} />
            ) : (
              "—"
            )}
          </dd>
        </div>
        {full ? (
          <div className={FACT}>
            <dt className={FACT_LABEL}>Ability</dt>
            <dd className={FACT_VALUE}>
              {battler.ability ? refName(battler.ability) : "—"}
            </dd>
          </div>
        ) : null}
      </dl>
      <ul className={`${PLAIN_LIST} grid gap-1 ${FOOTNOTE}`}>
        {battler.moves.map((move, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: move slots are positional
          <li key={index} className="flex justify-between gap-2">
            <span>{refName(move)}</span>
            <span className={`${MUTED} tabular-nums`}>
              {move.pp}
              {move.maxPp === null ? "" : ` / ${move.maxPp}`}
            </span>
          </li>
        ))}
      </ul>
      {full ? (
        <>
          <dl
            data-stats=""
            className={`m-0 grid grid-cols-[repeat(6,1fr)] gap-2 ${FOOTNOTE} tabular-nums`}
          >
            {STATS.map((key) => (
              <div key={key}>
                <dt className={`text-[11px] ${MUTED}`}>{key.toUpperCase()}</dt>
                <dd className="m-0">{battler.stats[key]}</dd>
              </div>
            ))}
          </dl>
          {stages.length > 0 ? (
            <p data-badges="stage" className={BATTLE_BADGES}>
              {stages.map((key) => (
                <span
                  key={key}
                  data-badge="stage"
                  className={`${BATTLE_BADGE} tabular-nums`}
                >
                  {key.toUpperCase()} {battler.statStages[key] > 0 ? "+" : ""}
                  {battler.statStages[key]}
                </span>
              ))}
            </p>
          ) : null}
        </>
      ) : null}
    </li>
  );
}

/** An opponent battler whose party mon is unrevealed says nothing about it, like a hidden tile. */
function HiddenBattlerCard() {
  return (
    <li
      data-battler="hidden"
      className={`${MON_CARD} min-h-22 items-center justify-center ${MUTED}`}
    >
      <BallIcon />
      <span className={HEADLINE}>?</span>
      <span className={VISUALLY_HIDDEN}>Unrevealed Pokémon</span>
    </li>
  );
}

function Side({
  label,
  battlers,
  full,
  hidden = () => false,
}: {
  label: string;
  battlers: readonly Battler[];
  full: boolean;
  /** True for a battler whose details must not show. */
  hidden?: (battler: Battler) => boolean;
}) {
  return (
    <section aria-label={label}>
      <h3 className={`mx-0 mt-0 mb-2 ${HEADLINE_TYPE}`}>{label}</h3>
      <ul className={`${PLAIN_LIST} grid gap-4`}>
        {battlers.map((battler) =>
          hidden(battler) ? (
            <HiddenBattlerCard key={`${battler.owner}-${battler.position}`} />
          ) : (
            <BattlerCard
              key={`${battler.owner}-${battler.position}`}
              battler={battler}
              full={full}
            />
          ),
        )}
      </ul>
    </section>
  );
}

function Meta({ battle }: { battle: ActiveBattle }) {
  return (
    <dl className={FACTS}>
      <div className={FACT}>
        <dt className={FACT_LABEL}>Kind</dt>
        <dd className={FACT_VALUE}>
          {battle.kind === "wild" ? "Wild" : "Trainer"}
        </dd>
      </div>
      <div className={FACT}>
        <dt className={FACT_LABEL}>Format</dt>
        <dd className={FACT_VALUE}>
          {battle.format === "double" ? "Double" : "Single"}
        </dd>
      </div>
      <div className={FACT}>
        <dt className={FACT_LABEL}>Modes</dt>
        <dd className={FACT_VALUE}>
          {battle.modes.length > 0 ? battle.modes.join(", ") : "—"}
        </dd>
      </div>
      <div className={FACT}>
        <dt className={FACT_LABEL}>Turn</dt>
        <dd className={FACT_VALUE}>{orDash(battle.turn)}</dd>
      </div>
    </dl>
  );
}

/** The wild header, or the stand-in for a trainer battle that has no trainer entry to carry the facts. */
function BattleHeader({ battle }: { battle: ActiveBattle }) {
  return (
    <li className={CARD}>
      <h3 className={HEADLINE}>
        {battle.kind === "wild" ? "Wild encounter" : "Trainer battle"}
      </h3>
      <Meta battle={battle} />
    </li>
  );
}

function TrainerCard({
  trainer,
  left,
  battle,
}: {
  trainer: Trainer;
  left: number | null;
  battle: ActiveBattle | null;
}) {
  return (
    <li className={CARD}>
      <div className={MON_NAMES}>
        <h3 className={`${HEADLINE} ${MON_TITLE}`}>{trainerTitle(trainer)}</h3>
        {trainer.name !== null && trainer.className !== null ? (
          <p className={SUBHEADLINE_MUTED}>{trainer.className}</p>
        ) : null}
      </div>
      {battle ? <Meta battle={battle} /> : null}
      <dl className={FACTS}>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Prize money</dt>
          <dd className={`${FACT_VALUE} tabular-nums`}>
            {orDash(trainer.prizeMoney)}
          </dd>
        </div>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Pokémon left</dt>
          <dd className={`${FACT_VALUE} tabular-nums`}>{orDash(left)}</dd>
        </div>
        <div className={FACT}>
          <dt className={FACT_LABEL}>Items</dt>
          <dd className={FACT_VALUE}>
            {trainer.items === null
              ? "—"
              : trainer.items.length === 0
                ? "None"
                : trainer.items.map(refName).join(", ")}
          </dd>
        </div>
      </dl>
    </li>
  );
}

function BallIcon() {
  return (
    <svg
      data-ball=""
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

const TILE = "flex flex-col gap-1 rounded-[8px] border-2 bg-surface-2 p-2";

function Tile({
  mon,
  active,
  showEggSpecies,
}: {
  mon: OpponentMon;
  active: boolean;
  showEggSpecies: boolean;
}) {
  return (
    <li
      data-tile="shown"
      data-active={active ? "" : undefined}
      className={`${TILE} ${active ? "border-blue" : "border-transparent"}`}
    >
      <SpeciesArt
        className="self-start"
        variant="menu"
        id={mon.species.id}
        name={mon.species.name}
        type={mon.types?.[0] ?? null}
        egg={mon.isEgg}
      />
      <span className={`${HEADLINE} ${MON_TITLE}`}>
        {mon.isEgg ? cardTitle(mon) : speciesName(mon)}
      </span>
      {mon.isEgg && showEggSpecies ? (
        <span className={FOOTNOTE_MUTED}>{speciesName(mon)}</span>
      ) : null}
      <span className={`${FOOTNOTE_MUTED} tabular-nums`}>
        Lv. {orDash(mon.level)}
      </span>
      <HpBar mon={mon} />
      <span className={FOOTNOTE}>{mon.status ?? ""}</span>
    </li>
  );
}

/**
 * An unrevealed tile keeps its place and says nothing about the mon: no species, level, HP, moves
 * or status, in text, labels or attributes (spec §11.4).
 */
function HiddenTile() {
  return (
    <li
      data-tile="hidden"
      className={`${TILE} min-h-22 items-center justify-center border-transparent ${MUTED}`}
    >
      <BallIcon />
      <span className={HEADLINE}>?</span>
      <span className={VISUALLY_HIDDEN}>Unrevealed Pokémon</span>
    </li>
  );
}

export function OpponentPartyView({
  battle,
  show,
  overridden,
  onChange,
}: {
  battle: ActiveBattle;
  show: boolean;
  overridden: boolean;
  onChange: (show: boolean) => void;
}) {
  const [showEggSpecies] = useShowEggSpecies();
  const activeSlots = new Set(
    battle.opponent.active.flatMap((b) =>
      b.partySlot === null ? [] : [b.partySlot],
    ),
  );
  const party = [...battle.opponent.party].sort(
    (a, b) => a.partySlot - b.partySlot,
  );
  return (
    <section className={`${CARD} mb-4`} aria-labelledby="party-heading">
      <div className={SPLIT_ROW}>
        <h3 id="party-heading" className={HEADLINE}>
          Opponent party
        </h3>
        <label className={`${FOOTNOTE} ${TOGGLE}`}>
          <input
            type="checkbox"
            className={FOCUS_RING}
            checked={show}
            disabled={overridden}
            onChange={(event) => onChange(event.currentTarget.checked)}
          />
          Show unrevealed opponent Pokémon
        </label>
      </div>
      {overridden ? (
        <p className={CAPTION_MUTED}>Set by the page address for this load.</p>
      ) : null}
      <ul className="mx-0 mt-2 mb-0 grid list-none grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2 p-0">
        {party.map((mon) =>
          mon.revealed || show ? (
            <Tile
              key={mon.partySlot}
              mon={mon}
              active={activeSlots.has(mon.partySlot)}
              showEggSpecies={showEggSpecies}
            />
          ) : (
            <HiddenTile key={mon.partySlot} />
          ),
        )}
      </ul>
    </section>
  );
}

function Field({ field }: { field: ActiveBattle["field"] }) {
  const { shared, player, opponent } = fieldBadges(field);
  if (shared.length + player.length + opponent.length === 0) return null;
  const group = (label: string, items: typeof shared) =>
    items.length === 0 ? null : (
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className={FOOTNOTE_MUTED}>{label}</span>
        <span data-badges="field" className={BATTLE_BADGES}>
          {items.map((item) => (
            <span key={item.key} data-badge="field" className={BATTLE_BADGE}>
              {item.label}
            </span>
          ))}
        </span>
      </div>
    );
  return (
    <section className={`${CARD} mb-4`} aria-label="Field">
      <h3 className={HEADLINE}>Field</h3>
      {group("Field", shared)}
      {group("Your side", player)}
      {group("Opponent's side", opponent)}
    </section>
  );
}

/**
 * An opponent battler is hidden unless the setting is on or its party mon is revealed. A null
 * `partySlot` or a slot with no party entry fails closed, like the party tiles.
 */
export function isHiddenBattler(
  battle: ActiveBattle,
  battler: Battler,
  show: boolean,
): boolean {
  if (show) return false;
  const mon = battle.opponent.party.find(
    (m) => m.partySlot === battler.partySlot,
  );
  return mon === undefined || !mon.revealed;
}

function ActiveView({ battle }: { battle: ActiveBattle }) {
  const { show, overridden, set } = useShowUnrevealed();
  const { trainers, party } = battle.opponent;
  return (
    <>
      <Title>Battle</Title>
      <div className="mx-0 my-4 grid grid-cols-[1fr] [align-items:start] gap-4 min-[1100px]:grid-cols-[1fr_auto_1fr]">
        <Side label="You" battlers={battle.player.active} full />
        <span
          className={`justify-self-center ${HEADLINE} ${MUTED}`}
          aria-hidden="true"
        >
          VS
        </span>
        <Side
          label="Opponent"
          battlers={battle.opponent.active}
          full={false}
          hidden={(battler) => isHiddenBattler(battle, battler, show)}
        />
      </div>
      <ul className="mx-0 mt-0 mb-4 grid list-none grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4 p-0">
        {battle.kind === "wild" || trainers.length === 0 ? (
          <BattleHeader battle={battle} />
        ) : (
          trainers.map((trainer, index) => (
            <TrainerCard
              // biome-ignore lint/suspicious/noArrayIndexKey: two trainers can share an id, and the index is what the party's `trainer` refers to
              key={`${trainer.id}-${index}`}
              trainer={trainer}
              left={pokemonLeft(partyOf(party, trainers, index))}
              battle={index === 0 ? battle : null}
            />
          ))
        )}
        {battle.player.partner ? (
          <TrainerCard
            trainer={battle.player.partner}
            left={null}
            battle={null}
          />
        ) : null}
      </ul>
      <OpponentPartyView
        battle={battle}
        show={show}
        overridden={overridden}
        onChange={set}
      />
      <Field field={battle.field} />
    </>
  );
}

function InactiveView({
  battle,
}: {
  battle: Extract<Battle, { active: false }>;
}) {
  const last = battle.lastBattle;
  return (
    <section className={READABLE} aria-labelledby="battle-title">
      <Title>No battle</Title>
      <p className={BODY_MUTED}>
        Nothing is being fought. The battle appears here as soon as one starts.
      </p>
      {last ? (
        <p className={FOOTNOTE}>
          <span className={MUTED}>Last battle: </span>
          {lastBattleSummary(last)}
          {" · "}
          <time dateTime={last.endedAt}>
            {new Date(last.endedAt).toLocaleString()}
          </time>
        </p>
      ) : null}
    </section>
  );
}

/** The Battle screen (spec §11.4). */
export function BattleScreen({ battle }: { battle: Loaded<Battle> }) {
  if (battle.kind === "loading") {
    return (
      <section aria-labelledby="battle-title">
        <Title>Battle</Title>
        <p className={BODY_MUTED}>Reading the battle…</p>
      </section>
    );
  }
  if (battle.kind === "unavailable") {
    return (
      <section aria-labelledby="battle-title">
        <Title>Battle</Title>
        <p className={BODY_MUTED}>
          The battle can't be read right now. It appears as soon as the game
          provides it.
        </p>
      </section>
    );
  }
  return battle.value.active ? (
    <section aria-labelledby="battle-title">
      <ActiveView battle={battle.value} />
    </section>
  ) : (
    <InactiveView battle={battle.value} />
  );
}
