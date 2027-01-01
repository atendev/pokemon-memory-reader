import type {
  ActiveBattle,
  Battle,
  Battler,
  LastBattle,
  OpponentMon,
  Pokemon,
  Trainer,
} from "@pokemon-memory-reader/api/schemas";
import type {
  BattleField,
  BattleMode,
  BattleOutcome,
} from "@pokemon-memory-reader/api/types";
import type { Result } from "../format/types";

/** Folds decoded inputs into a value with program-tracked fields. `value: null` emits nothing (spec §7.8). */
export interface Tracker<In, Out, S> {
  initial(): S;
  step(
    state: S,
    input: In,
    now: number,
  ): {
    readonly state: S;
    readonly value: Out | null;
    /** Log lines the caller writes at warn level. The tracker does no I/O. */
    readonly warnings: readonly string[];
  };
}

/** An opponent party mon as a decoder returns it: the tracker adds `revealed`. */
export type OpponentMonFrame = Pokemon & {
  partySlot: number;
  trainer: number | null;
};

/**
 * A decoded snapshot of one valid battle read, before the fields the program tracks (`battleId`,
 * `revealed`, `lastBattle`). Every generation's decoder returns this one shape (interfaces 004).
 */
export interface BattleFrame {
  readonly kind: ActiveBattle["kind"];
  readonly format: ActiveBattle["format"];
  readonly modes: readonly BattleMode[];
  readonly turn: number | null;
  readonly player: {
    readonly active: readonly Battler[];
    readonly partner: Trainer | null;
  };
  readonly opponent: {
    readonly active: readonly Battler[];
    readonly party: readonly OpponentMonFrame[];
    readonly trainers: readonly Trainer[];
  };
  readonly field: BattleField;
  /** False for the Gen 3 battle kinds that spec §7.8 lists as having no table-derived fields, so every such `Trainer` field stays null. */
  readonly tableDerived?: false;
  /** The wild mon's battle struct holds the player's values after Transform, so its party entry is only as good as what the game left alone. */
  readonly wildTransformed?: boolean;
  /** Why the active mons may still be the last battle's. It holds back a battle's first frame only, since the two can differ for a moment later on. */
  readonly stale?: string | undefined;
}

/**
 * One read cycle's battle input. `set` carries the decoder's validation result: a frame needs a
 * non-zero opponent active species and a party count from 1 to 6 (spec §7.8). `clear` carries the
 * outcome, which the decoder reads in the same cycle the flag reads clear (spec §6.4, so stale
 * globals don't leak in). `ended` is the Gen 1 `wIsInBattle == 0xFF` end marker (amendment 025
 * item 4).
 */
export type BattleTick =
  | { readonly flag: "set"; readonly frame: Result<BattleFrame> }
  | {
      readonly flag: "clear";
      readonly outcome: BattleOutcome;
      /** Set where a wild battle reads the same memory differently (Gen 1-2). */
      readonly wildOutcome?: BattleOutcome;
    }
  | { readonly flag: "ended" };

/** The game sets the Gen 1 end marker only after a blackout (amendment 025 item 4). */
export const GEN1_END_MARKER_OUTCOME: BattleOutcome = "lost";

/** Consecutive failing reads with the flag set before the one warning (amendment 025 item 2). */
export const VALIDATION_WARNING_MS = 2000;

export interface BattleTrackerState {
  /** Counts battles gone active. 0 until the first. Reset by `initial()` on a game change (spec §7.8). */
  readonly battleId: number;
  /** The last valid active value. It is held while validation fails and null while inactive. */
  readonly active: ActiveBattle | null;
  /** Opponent party slots revealed in the current battle. Empty while inactive. */
  readonly revealed: ReadonlySet<number>;
  /** Never carried on the active shape. Replaced when a battle ends. */
  readonly lastBattle: LastBattle | null;
  /** True once the resource has emitted, so a first invalid read still serves the inactive shape. */
  readonly emitted: boolean;
  /** When the current run of failing reads began, in the caller's clock. */
  readonly failingSince: number | null;
  /** True once this flag-set period has warned. The period ends when the flag reads clear. */
  readonly warned: boolean;
}

function byCodePoint(a: string, b: string): number {
  const left = Array.from(a, (ch) => ch.codePointAt(0) ?? 0);
  const right = Array.from(b, (ch) => ch.codePointAt(0) ?? 0);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return left.length - right.length;
}

/** Unique and sorted, so reordered or repeated tags never look like a change (amendment 015 item 6). */
function normalizeModes(modes: readonly BattleMode[]): BattleMode[] {
  return [...new Set(modes)].sort(byCodePoint);
}

/**
 * A trainer mon counts as revealed once any valid frame lists its slot as an opponent battler's
 * `partySlot`, or its HP is below max (a mon sent out before the program attached). It stays
 * revealed for the battle.
 */
function revealedSlots(
  previous: ReadonlySet<number>,
  frame: BattleFrame,
): Set<number> {
  const next = new Set(previous);
  for (const battler of frame.opponent.active) {
    if (battler.partySlot !== null) next.add(battler.partySlot);
  }
  for (const mon of frame.opponent.party) {
    if (mon.hp !== null && mon.maxHp !== null && mon.hp < mon.maxHp) {
      next.add(mon.partySlot);
    }
  }
  return next;
}

/**
 * A transformed wild mon's party entry stays the one read before it transformed, with its current HP
 * and status (spec §7.8). Species, level and max HP survive Transform, so they tell whether the held
 * entry is the same mon: a missed battle end could otherwise hand it to the next one.
 */
function opponentParty(
  previous: ActiveBattle | null,
  frame: BattleFrame,
): readonly OpponentMonFrame[] {
  const held = previous?.kind === "wild" ? previous.opponent.party[0] : null;
  const [mon] = frame.opponent.party;
  if (
    !frame.wildTransformed ||
    !held ||
    !mon ||
    held.species.id !== mon.species.id ||
    held.level !== mon.level ||
    held.maxHp !== mon.maxHp
  )
    return frame.opponent.party;
  return [{ ...held, hp: mon.hp, status: mon.status }];
}

function activeValue(
  battleId: number,
  frame: BattleFrame,
  party: readonly OpponentMonFrame[],
  revealed: ReadonlySet<number>,
): ActiveBattle {
  return {
    active: true,
    battleId,
    kind: frame.kind,
    format: frame.format,
    modes: normalizeModes(frame.modes),
    turn: frame.turn,
    player: {
      active: [...frame.player.active],
      partner: frame.player.partner,
    },
    opponent: {
      active: [...frame.opponent.active],
      party: party.map(
        (mon): OpponentMon => ({
          ...mon,
          revealed: frame.kind === "wild" || revealed.has(mon.partySlot),
        }),
      ),
      trainers: [...frame.opponent.trainers],
    },
    field: frame.field,
  };
}

function freeze(
  battle: ActiveBattle,
  outcome: BattleOutcome,
  now: number,
): LastBattle {
  return {
    battleId: battle.battleId,
    outcome,
    endedAt: new Date(now).toISOString(),
    kind: battle.kind,
    format: battle.format,
    modes: battle.modes,
    trainers: battle.opponent.trainers,
    opponentParty: battle.opponent.party,
  };
}

function endOutcome(
  tick: Exclude<BattleTick, { readonly flag: "set" }>,
  kind: ActiveBattle["kind"],
): BattleOutcome {
  if (tick.flag === "ended") return GEN1_END_MARKER_OUTCOME;
  return kind === "wild" ? (tick.wildOutcome ?? tick.outcome) : tick.outcome;
}

function inactiveValue(lastBattle: LastBattle | null): Battle {
  return { active: false, lastBattle };
}

/**
 * The one battle tracker, between the per-format decoders and the API (spec §7.8, §6.4, amendments
 * 015 and 025). A pure fold with no emulator I/O. It owns the active flip, `battleId`, `lastBattle`,
 * `revealed` and the validation warning, so every format gets them the same way.
 *
 * The loop calls `initial()` for a new game or a restart and keeps the state across an adapter
 * reconnect to the same game, so a reconnect mid-battle neither bumps `battleId` nor logs the
 * encounter twice.
 */
export const battleTracker: Tracker<BattleTick, Battle, BattleTrackerState> = {
  initial: () => ({
    battleId: 0,
    active: null,
    revealed: new Set(),
    lastBattle: null,
    emitted: false,
    failingSince: null,
    warned: false,
  }),

  step(state, tick, now) {
    if (tick.flag !== "set") {
      const lastBattle =
        state.active === null
          ? state.lastBattle
          : freeze(state.active, endOutcome(tick, state.active.kind), now);
      return {
        state: {
          ...state,
          active: null,
          revealed: new Set(),
          lastBattle,
          emitted: true,
          failingSince: null,
          warned: false,
        },
        value: inactiveValue(lastBattle),
        warnings: [],
      };
    }

    const failure = !tick.frame.ok
      ? tick.frame.reason
      : state.active === null
        ? tick.frame.value.stale
        : undefined;
    if (tick.frame.ok && failure === undefined) {
      const frame = tick.frame.value;
      const battleId =
        state.active === null ? state.battleId + 1 : state.battleId;
      const revealed = revealedSlots(
        state.active === null ? new Set() : state.revealed,
        frame,
      );
      const party = opponentParty(state.active, frame);
      const active = activeValue(battleId, frame, party, revealed);
      return {
        state: {
          ...state,
          battleId,
          active,
          revealed,
          emitted: true,
          failingSince: null,
        },
        value: active,
        warnings: [],
      };
    }

    // The flag is set and validation failed. Hold the last valid state and emit nothing, apart from
    // the inactive shape before anything was served. The clock only drives the one warning.
    const failingSince = state.failingSince ?? now;
    const warn = !state.warned && now - failingSince >= VALIDATION_WARNING_MS;
    return {
      state: {
        ...state,
        emitted: true,
        failingSince,
        warned: state.warned || warn,
      },
      value: state.emitted ? null : inactiveValue(state.lastBattle),
      warnings: warn
        ? [
            `Battle data has failed validation for ${VALIDATION_WARNING_MS / 1000} s while the in-battle flag is set: ${failure}`,
          ]
        : [],
    };
  },
};
