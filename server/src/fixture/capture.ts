import {
  type Domain,
  type MemoryAddress,
  mapPointerValue,
} from "@pokemon-memory-reader/internal/memory";
import type { Adapter } from "../adapter/types";
import type { Region } from "../format/regions";
import { declaredRegions } from "../format/registry";
import { runJob } from "../loop/job";
import { PointerCache, readBatch, type SliceFailure } from "../loop/plan";
import { type Profile, platformOf } from "../profile/schema";
import type { RecordedRegion } from "./file";

const READ_TIMEOUT_MS = 2000;
const ATTEMPTS = 5;

/** Where one declared region sat in memory for this capture. */
export interface Located {
  readonly part: string;
  readonly name: string;
  readonly at: MemoryAddress;
  readonly length: number;
}

export interface Capture {
  /** The recorded memory as non-overlapping regions. */
  readonly regions: readonly RecordedRegion[];
  /** Every declared region that was read, so `--anonymize` can find the fields to rewrite. */
  readonly located: readonly Located[];
}

interface Piece {
  readonly domain: Domain;
  readonly offset: number;
  readonly bytes: Uint8Array;
}

/** Joins overlapping and touching pieces, since a fixture rejects overlapping regions. */
function union(pieces: readonly Piece[]): RecordedRegion[] {
  const sorted = [...pieces].sort(
    (a, b) => a.domain.localeCompare(b.domain) || a.offset - b.offset,
  );
  const groups: Piece[][] = [];
  let end = 0;
  for (const piece of sorted) {
    const group = groups.at(-1);
    if (group && group[0]?.domain === piece.domain && piece.offset <= end) {
      group.push(piece);
      end = Math.max(end, piece.offset + piece.bytes.length);
    } else {
      groups.push([piece]);
      end = piece.offset + piece.bytes.length;
    }
  }
  return groups.map((group) => {
    const { domain, offset } = group[0] as Piece;
    const length = Math.max(
      ...group.map((p) => p.offset + p.bytes.length - offset),
    );
    const bytes = new Uint8Array(length);
    for (const p of group) bytes.set(p.bytes, p.offset - offset);
    return { domain, offset, bytes };
  });
}

const littleEndian = (value: number, width: number): Uint8Array =>
  Uint8Array.from({ length: width }, (_, i) => (value >>> (8 * i)) & 0xff);

/**
 * Reads every region the profile's decoders declare, pointer words included, with the batches the
 * read loop uses (spec §12.4). ROM is never read. A null pointer records its word and nothing
 * behind it. A pointer that moves mid-read starts the request over.
 */
export async function captureMemory(
  adapter: Adapter,
  profile: Profile,
): Promise<Capture> {
  const platform = platformOf[profile.dataFormat];
  const declared = declaredRegions(profile);
  const pieces: Piece[] = [];
  const located: Located[] = [];

  for (const parts of [declared.main, declared.boxes]) {
    if (parts.length === 0) continue;
    const entries = parts.flatMap(({ part, regions }) =>
      Object.entries(regions).map(([name, region]) => ({ part, name, region })),
    );

    let failure: SliceFailure | string = "no_data";
    let done = false;
    for (let attempt = 0; attempt < ATTEMPTS && !done; attempt++) {
      const pointers = new PointerCache();
      const cycle = await runJob(
        readBatch(
          parts.map((p) => p.regions),
          { mergeGap: adapter.limits.mergeGap, platform, pointers },
        ),
        (ranges) => adapter.read(ranges, READ_TIMEOUT_MS),
      );
      if (cycle.kind !== "sample") {
        failure = cycle.outcome.kind;
        continue;
      }

      const found: { piece: Piece; at: Located }[] = [];
      const words: Piece[] = [];
      let bad: string | null = null;
      for (const { part, name, region } of entries) {
        const sliced = cycle.sample.slices({ [name]: region });
        if (region.kind === "pointer") {
          const value = pointers.get(region.at);
          if (value === undefined) bad = `pointer_unread (${part}.${name})`;
          else
            words.push({
              ...region.at.at,
              bytes: littleEndian(value, region.at.width),
            });
        }
        if (!sliced.ok) {
          if (sliced.reason !== "null_pointer")
            bad = `${sliced.reason} (${part}.${name})`;
          continue;
        }
        const at = addressOf(region, pointers, platform);
        const bytes = sliced.slices[name]?.raw();
        if (!at || !bytes || at.domain === "rom") continue;
        found.push({
          piece: { ...at, bytes: new Uint8Array(bytes) },
          at: { part, name, at, length: bytes.length },
        });
      }
      if (bad !== null) {
        failure = bad;
        continue;
      }
      pieces.push(...words, ...found.map((f) => f.piece));
      located.push(...found.map((f) => f.at));
      done = true;
    }
    if (!done)
      throw new Error(
        `Could not read the game's memory after ${ATTEMPTS} tries: ${failure}`,
      );
  }

  return { regions: union(pieces), located };
}

function addressOf(
  region: Region,
  pointers: PointerCache,
  platform: "gb" | "gba",
): MemoryAddress | null {
  if (region.kind === "static") return region.at;
  const value = pointers.get(region.at);
  if (value === undefined) return null;
  const base = mapPointerValue(platform, value, region.at.bank);
  return (
    base && { domain: base.domain, offset: base.offset + region.at.offset }
  );
}
