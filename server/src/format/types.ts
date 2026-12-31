import type {
  Bag,
  Boxes,
  Party,
  Player,
} from "@pokemon-memory-reader/api/schemas";
import type { DataFormatId, Profile } from "../profile/schema";
import type { BattleFrame, BattleTick } from "../resource/battle-tracker";
import type { Bytes } from "./bytes";
import type { Regions, Slices } from "./regions";

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: string };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail(reason: string): Result<never> {
  return { ok: false, reason };
}

/** One part of a decoder: what it reads and how it turns those bytes into a value. */
export interface ResourceDecoder<P, R extends Regions, T> {
  /** Every region at its maximum size (full party, all boxes). Same profile, same regions. */
  regions(profile: P): R;
  /** Pure. Returns fail() for expected bad data, such as a checksum mismatch. Throws only on a bug. */
  decode(slices: Slices<R>, ctx: DecodeContext<P>): Result<T>;
}

/**
 * What one read cycle learned about the in-battle flag without reading the battle: the flag
 * reads clear (with the outcome read in the same cycle), is the Gen 1 end marker, or is set
 * and the full frame still has to be read.
 */
export type ClearTick = Extract<BattleTick, { readonly flag: "clear" }>;

export type BattleProbe =
  | { readonly flag: "set" }
  | Exclude<BattleTick, { readonly flag: "set" }>;

/**
 * A format's battle reader in two reads (spec §8.2). `probe` is the in-battle flag and the
 * outcome, which the loop reads every tick. `frame` is those plus everything a battle needs, and
 * is read while the flag is set. Both return a tick the tracker folds (interfaces 004).
 */
export interface BattleDecoder<P> {
  readonly probe: ResourceDecoder<P, Regions, BattleProbe>;
  readonly frame: ResourceDecoder<P, Regions, BattleTick>;
  /**
   * The outcome, for a format whose probe and frame leave it `unknown`. It is its own part, read
   * in the same batch, so a failed read never holds back the flag.
   */
  readonly result?: ResourceDecoder<P, Regions, ClearTick>;
  /** The trainer tables' part of a battle, for formats that have one. A frame without it keeps the nulls the frame decoder left. */
  readonly trainers?: TrainerFill<P>;
}

/** RAM the trainer fields need besides the frame. Its own part, so an unreadable pointer nulls the money and the rival name and never the frame. */
export interface BattleExtras {
  readonly moneyMultiplier: number;
  /** The rival's saved name. Null when the profile names no rival classes, or the save holds none. */
  readonly rivalName: string | null;
}

/**
 * Fills the `Trainer` fields that come from ROM tables (spec §7.8). The frame decoder lists each
 * trainer with those fields null. The loop reads the ROM regions `rom` names, once per session for
 * each name, and `fill` returns the frame with the fields set. A region the profile has no table
 * for, or that failed to read, is absent from `rom` and nulls only the fields that need it.
 */
export interface TrainerFill<P> {
  /** The RAM the trainer fields need. Read in the frame's batch. */
  readonly extras: ResourceDecoder<P, Regions, BattleExtras>;
  /** The ROM regions this frame's trainers need, named so the loop can cache them. None for a battle that has no tables. */
  rom(profile: P, frame: BattleFrame): Regions;
  /** Every ROM region at its maximum size, for the bridge request caps. */
  maxRom(profile: P): Regions;
  /** Pure. `rom` holds the slice of each region that was read. */
  fill(
    frame: BattleFrame,
    ctx: DecodeContext<P>,
    rom: Readonly<Record<string, Bytes>>,
    extras: BattleExtras | null,
  ): BattleFrame;
}

export interface BoxDecoder<P> extends ResourceDecoder<P, Regions, Boxes> {
  /** The box count the format fixes, so `/boxes/:n` can refuse an out-of-range `n` before any read (amendment 020 §3). */
  readonly count: number;
  /** Every box unreadable, for a read that failed outright (spec §7.9). */
  unreadable(): Boxes;
  /** Regions whose failed read leaves their slice out instead of failing the whole resource. */
  readonly optional?: readonly string[];
}

export interface Decoder<F extends DataFormatId> {
  readonly party?: ResourceDecoder<Profile<F>, Regions, Party>;
  readonly boxes?: BoxDecoder<Profile<F>>;
  readonly player?: ResourceDecoder<Profile<F>, Regions, Player>;
  readonly bag?: ResourceDecoder<Profile<F>, Regions, Bag>;
  readonly battle?: BattleDecoder<Profile<F>>;
}

/** Everything a decoder gets besides its slices. Built once per loaded game. */
export interface DecodeContext<P> {
  readonly profile: P;
  readonly charmap: Charmap;
  readonly names: Names;
  readonly speciesData: SpeciesDataLookup;
  readonly moveData: MoveDataLookup;
  /** The location ID a map shows as, for a format that stores none. null when the map has none. */
  mapSection(mapNumber: number, mapGroup?: number): number | null;
  /** The item IDs of the TMs, then the HMs, for a format whose game counts them by number. */
  readonly tmhmItems: readonly number[];
}

/** A character set inside a charmap: Japanese games use kana, every other language uses latin. */
export type CharSet = "latin" | "kana";

export interface Charmap {
  /** Decodes up to the game's terminator or `maxLength`. An unmapped byte gives U+FFFD. */
  decode(bytes: Bytes, maxLength?: number, set?: CharSet): string;
}

/** null: an ID beyond the table, an empty entry, a discarded table or no ROM access (spec §5.5). */
export interface Names {
  species(id: number): string | null;
  moves(id: number): string | null;
  items(id: number): string | null;
  abilities(id: number): string | null;
  locations(id: number): string | null;
}

export interface SpeciesInfo {
  readonly genderRatio: number;
  readonly growthRate: number;
  readonly abilities: readonly [number, number];
  /** CFRU only. 0 when the species has none. */
  readonly hiddenAbility?: number;
  /** Raw type IDs. Each format maps them through its own type table (amendment 016 §3). */
  readonly types: readonly [number, number];
}

/** Each lookup returns null when its table failed or the ID falls outside it (spec §5.6). */
export interface SpeciesDataLookup {
  info(species: number): SpeciesInfo | null;
  dex(species: number): number | null;
  /** The level an experience total has in a growth group. null above the cap or without a table. */
  level(growthRate: number, experience: number): number | null;
}

export interface MoveDataLookup {
  move(id: number): { readonly typeId: number; readonly basePp: number } | null;
}
