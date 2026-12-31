import type { Domain, Platform } from "@pokemon-memory-reader/internal/memory";
import {
  type FixtureFile,
  type RecordedRegion,
  recordedRegions,
} from "../fixture/file";
import {
  type FrameState,
  type ReplayFrames,
  replayFrames,
  type SequenceFile,
} from "../fixture/sequence";
import type { DataFormatId } from "../profile/schema";
import type {
  Adapter,
  AdapterLimits,
  AdapterState,
  Range,
  ReadOutcome,
} from "./types";

const PLATFORMS: Record<DataFormatId, Platform> = {
  gen1: "gb",
  gen2: "gb",
  gen3: "gba",
  cfru: "gba",
};

const group = (regions: FrameState): Map<Domain, RecordedRegion[]> =>
  new Map(
    [...Map.groupBy(regions, (r) => r.domain)].map(([domain, list]) => [
      domain,
      [...list].sort((a, b) => a.offset - b.offset),
    ]),
  );

const hex = (value: number): string => `0x${value.toString(16)}`;

const isSequence = (
  source: FixtureFile | SequenceFile | ReplayFrames,
): source is SequenceFile => "frames" in source;

const isReplay = (
  source: FixtureFile | SequenceFile | ReplayFrames,
): source is ReplayFrames => "states" in source;

/**
 * Serves a fixture's recorded regions through the adapter interface (spec §12.3). A sequence file,
 * or the frames a test helper built (`ReplayFrames`), starts on frame 0, and `advance()` moves to
 * the next frame (ticket 130). A read that
 * strays outside the recorded bytes rejects, so a decoder that reads undeclared memory fails
 * loudly. The fixture holds no ROM, so the state has no `rom` domain and a read of `rom` rejects. A
 * loader that treats the profile's ROM tables as missing (spec §12.2) is a later ticket.
 */
export class SliceAdapter implements Adapter {
  readonly id = "slice";
  /** A merged range never spans a gap, so it never reads bytes the capture skipped. */
  readonly limits: AdapterLimits = { minIntervalMs: 0, mergeGap: 0 };
  readonly state: AdapterState;
  readonly #states: readonly FrameState[];
  #frame = 0;
  #regions: Map<Domain, RecordedRegion[]>;

  constructor(source: FixtureFile | SequenceFile | ReplayFrames) {
    const dataFormat = source.dataFormat;
    this.#states = isReplay(source)
      ? source.states
      : isSequence(source)
        ? replayFrames(source).states
        : [recordedRegions(source)];
    if (this.#states.length === 0) throw new Error("SliceAdapter: no frames");
    this.#regions = group(this.#states[0] as FrameState);
    // The recorded extent per domain, not the emulator's real domain size.
    const domains: Partial<Record<Domain, number>> = {};
    for (const { domain, offset, bytes } of this.#states[0] as FrameState) {
      domains[domain] = Math.max(domains[domain] ?? 0, offset + bytes.length);
    }
    this.state = {
      connection: "connected",
      bridge: null,
      problem: null,
      game: {
        platform: PLATFORMS[dataFormat],
        crc32: null,
        sha1: null,
        romName: null,
        domains,
      },
      gameEpoch: 1,
    };
  }

  /** The frame being served, from 0. */
  get frame(): number {
    return this.#frame;
  }

  /** How many frames the source holds. A plain fixture holds one. */
  get frameCount(): number {
    return this.#states.length;
  }

  /** Moves to the next frame. Past the last frame it throws, and the adapter stays on the last. */
  advance(): void {
    if (this.#frame + 1 >= this.#states.length)
      throw new Error(
        `SliceAdapter: advance() past the last frame (frame ${this.#frame} of ${this.#states.length})`,
      );
    this.#frame += 1;
    this.#regions = group(this.#states[this.#frame] as FrameState);
  }

  subscribe(): () => void {
    return () => {};
  }

  /** Whether the current frame holds every byte of the range. */
  records({ domain, offset, length }: Range): boolean {
    return (this.#regions.get(domain) ?? []).some(
      (region) =>
        region.offset <= offset &&
        offset + length <= region.offset + region.bytes.length,
    );
  }

  async read(
    ranges: readonly Range[],
    _timeoutMs?: number,
  ): Promise<ReadOutcome> {
    return { kind: "data", slices: ranges.map((range) => this.#slice(range)) };
  }

  /** The range's bytes from recorded regions that cover it end to end, or a throw. */
  #slice({ domain, offset, length }: Range): Uint8Array {
    const out = new Uint8Array(length);
    let at = offset;
    const end = offset + length;
    for (const region of this.#regions.get(domain) ?? []) {
      if (at >= end) break;
      const regionEnd = region.offset + region.bytes.length;
      if (regionEnd <= at) continue;
      if (region.offset > at) break;
      const take = Math.min(end, regionEnd);
      out.set(
        region.bytes.subarray(at - region.offset, take - region.offset),
        at - offset,
      );
      at = take;
    }
    if (at < end) {
      throw new Error(
        `SliceAdapter: read of ${domain} ${hex(offset)}..${hex(end)} reaches ${hex(at)}, which no recorded region covers`,
      );
    }
    return out;
  }
}
