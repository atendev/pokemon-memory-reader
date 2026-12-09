import { createHash } from "node:crypto";
import { DOMAINS } from "@pokemon-memory-reader/internal/memory";
import { z } from "zod";
import type { DataFormatId } from "../profile/schema";
import {
  checkRegionOverlaps,
  fromBase64,
  metaShape,
  type RecordedRegion,
  regionSchema,
  sha256,
  toBase64,
} from "./file";

/**
 * Two changed ranges closer than this many unchanged bytes join into one patch. The joined patch
 * carries the unchanged bytes between them, which costs a few bytes and saves a patch's overhead.
 */
export const PATCH_MERGE_GAP = 16;

const patchSchema = z
  .object({
    domain: z.enum(DOMAINS).refine((domain) => domain !== "rom", {
      error: "a patch never touches the rom domain (spec §12.2)",
    }),
    offset: z.number().int().nonnegative(),
    length: z.number().int().positive(),
    bytes: z.base64(),
  })
  .strict()
  .superRefine((patch, ctx) => {
    const length = fromBase64(patch.bytes).length;
    if (length !== patch.length)
      ctx.addIssue({
        code: "custom",
        path: ["bytes"],
        message: `bytes decode to ${length} bytes but length says ${patch.length}`,
      });
  });

const frameSchema = z
  .object({
    description: z.string(),
    sha256: z
      .string()
      .regex(/^[0-9a-f]{64}$/, "sha256 is 64 lowercase hex digits"),
    regions: z.array(regionSchema).min(1).optional(),
    patches: z.array(patchSchema).optional(),
  })
  .strict();

/**
 * A sequence file `<slug>.sequence.json` (ticket 130). Frame 0 holds the regions in full and every
 * later frame holds patches against the frame before it. A frame's `sha256` covers the whole region
 * set once the frame has applied (see `stateHash`).
 */
export const SequenceFile = z
  .object({ ...metaShape, frames: z.array(frameSchema).min(1) })
  .strict()
  .superRefine((sequence, ctx) => {
    const [first, ...later] = sequence.frames;
    if (!first) return;
    if (!first.regions)
      ctx.addIssue({
        code: "custom",
        path: ["frames", 0],
        message: "frame 0 holds the regions in full",
      });
    if (first.patches)
      ctx.addIssue({
        code: "custom",
        path: ["frames", 0, "patches"],
        message: "frame 0 holds regions, not patches",
      });
    const regions = first.regions ?? [];
    checkRegionOverlaps(regions, ["frames", 0, "regions"], ctx);
    later.forEach((frame, i) => {
      const at = i + 1;
      if (frame.regions)
        ctx.addIssue({
          code: "custom",
          path: ["frames", at, "regions"],
          message:
            "only frame 0 holds regions, a sequence never adds a region (a new region set is a new slug)",
        });
      if (!frame.patches) {
        ctx.addIssue({
          code: "custom",
          path: ["frames", at, "patches"],
          message:
            "a later frame holds patches, an empty list when nothing changed",
        });
        return;
      }
      checkRegionOverlaps(frame.patches, ["frames", at, "patches"], ctx);
      frame.patches.forEach((patch, p) => {
        const home = regions.find(
          (r) =>
            r.domain === patch.domain &&
            r.offset <= patch.offset &&
            patch.offset + patch.length <= r.offset + r.length,
        );
        if (!home)
          ctx.addIssue({
            code: "custom",
            path: ["frames", at, "patches", p],
            message: `lies outside frame 0's regions (${patch.domain} ${patch.offset}..${patch.offset + patch.length})`,
          });
      });
    });
  });
export type SequenceFile = z.infer<typeof SequenceFile>;
export type SequenceMeta = Omit<SequenceFile, "frames">;
export type Patch = z.infer<typeof patchSchema>;

/** The memory one frame holds, as the SliceAdapter serves it. */
export type FrameState = readonly RecordedRegion[];

/** What a SliceAdapter replays: the state of every frame, whether read from a file or built by a test helper. */
export interface ReplayFrames {
  readonly dataFormat: DataFormatId;
  readonly states: readonly FrameState[];
}

/** The hash a frame's `sha256` holds: each region as `domain:offset:length:` then its bytes, in region order. */
export function stateHash(regions: FrameState): string {
  const hash = createHash("sha256");
  for (const { domain, offset, bytes } of regions) {
    hash.update(`${domain}:${offset}:${bytes.length}:`);
    hash.update(bytes);
  }
  return hash.digest("hex");
}

const clone = (regions: FrameState): RecordedRegion[] =>
  regions.map((r) => ({ ...r, bytes: new Uint8Array(r.bytes) }));

/**
 * Applies a frame's patches to a copy of the state before it. A patch lies inside one region, which
 * the schema has already checked.
 */
function applyPatches(
  before: FrameState,
  patches: readonly Patch[],
): RecordedRegion[] {
  const next = clone(before);
  for (const patch of patches) {
    const home = next.find(
      (r) =>
        r.domain === patch.domain &&
        r.offset <= patch.offset &&
        patch.offset + patch.length <= r.offset + r.bytes.length,
    );
    if (!home)
      throw new Error(
        `patch outside the regions: ${patch.domain} ${patch.offset}`,
      );
    home.bytes.set(fromBase64(patch.bytes), patch.offset - home.offset);
  }
  return next;
}

/** Builds each frame's state from the file. A `sha256` that doesn't match its frame throws. */
export function frameStates(
  sequence: SequenceFile,
  source = "sequence",
): FrameState[] {
  const states: FrameState[] = [];
  sequence.frames.forEach((frame, i) => {
    const state =
      i === 0
        ? (frame.regions ?? []).map(
            ({ domain, offset, bytes }): RecordedRegion => ({
              domain,
              offset,
              bytes: fromBase64(bytes),
            }),
          )
        : applyPatches(states[i - 1] as FrameState, frame.patches ?? []);
    if (stateHash(state) !== frame.sha256)
      throw new Error(
        `${source}: frame ${i} (${frame.description}) does not match its sha256. The file was edited or the patches are wrong.`,
      );
    states.push(state);
  });
  return states;
}

export const replayFrames = (
  sequence: SequenceFile,
  source?: string,
): ReplayFrames => ({
  dataFormat: sequence.dataFormat,
  states: frameStates(sequence, source),
});

/** Checks `text` against the sequence schema and replays every frame, so a bad `sha256` fails the load. */
export function parseSequence(text: string, source = "sequence"): SequenceFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new Error(`${source}: not JSON (${(error as Error).message})`);
  }
  const parsed = SequenceFile.safeParse(json);
  if (!parsed.success)
    throw new Error(`${source}:\n${z.prettifyError(parsed.error)}`);
  frameStates(parsed.data, source);
  return parsed.data;
}

export async function loadSequence(path: string): Promise<SequenceFile> {
  return parseSequence(await Bun.file(path).text(), path);
}

/** The file text: two-space JSON and a trailing newline, so a new frame diffs as added lines. */
export function serializeSequence(sequence: SequenceFile): string {
  return `${JSON.stringify(SequenceFile.parse(sequence), null, 2)}\n`;
}

const frameOf = (description: string, regions: FrameState) => ({
  description,
  sha256: stateHash(regions),
});

/** A sequence of one frame: frame 0, holding the regions in full. */
export function startSequence(
  meta: SequenceMeta,
  description: string,
  regions: FrameState,
): SequenceFile {
  return SequenceFile.parse({
    ...meta,
    frames: [
      {
        ...frameOf(description, regions),
        regions: regions.map(({ domain, offset, bytes }) => ({
          domain,
          offset,
          length: bytes.length,
          sha256: sha256(bytes),
          bytes: toBase64(bytes),
        })),
      },
    ],
  });
}

/** What differs between two region layouts (domain, offset, length), or null when they match. */
export function layoutDifference(
  expected: FrameState,
  actual: FrameState,
): string | null {
  const show = (r: RecordedRegion) =>
    `${r.domain} 0x${r.offset.toString(16)} +${r.bytes.length}`;
  const sort = (regions: FrameState) =>
    [...regions].sort(
      (a, b) => a.domain.localeCompare(b.domain) || a.offset - b.offset,
    );
  const a = sort(expected);
  const b = sort(actual);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const [x, y] = [a[i], b[i]];
    if (!x)
      return `the capture has an extra region, ${show(y as RecordedRegion)}`;
    if (!y) return `the capture lacks the region ${show(x)}`;
    if (show(x) !== show(y))
      return `frame 0 has ${show(x)} where the capture has ${show(y)}`;
  }
  return null;
}

/** Byte runs where `after` differs from `before`, joined when closer than `PATCH_MERGE_GAP`. */
export function diffPatches(before: FrameState, after: FrameState): Patch[] {
  const patches: Patch[] = [];
  for (const old of before) {
    const domain = old.domain;
    if (domain === "rom") continue;
    const now = after.find(
      (r) => r.domain === old.domain && r.offset === old.offset,
    );
    if (!now) continue;
    let start = -1;
    let lastChanged = -1;
    const flush = () => {
      if (start < 0) return;
      const bytes = now.bytes.slice(start, lastChanged + 1);
      patches.push({
        domain,
        offset: old.offset + start,
        length: bytes.length,
        bytes: toBase64(bytes),
      });
      start = -1;
    };
    for (let i = 0; i < old.bytes.length; i++) {
      if (old.bytes[i] === now.bytes[i]) continue;
      if (start >= 0 && i - lastChanged - 1 >= PATCH_MERGE_GAP) flush();
      if (start < 0) start = i;
      lastChanged = i;
    }
    flush();
  }
  return patches;
}

/** The sequence with one more frame: the patches that turn its last state into `regions`. The layout must match frame 0's. */
export function appendFrame(
  sequence: SequenceFile,
  description: string,
  regions: FrameState,
): SequenceFile {
  const last = frameStates(sequence).at(-1) as FrameState;
  const difference = layoutDifference(last, regions);
  if (difference !== null) throw new Error(difference);
  // Frame 0's region order is the order every frame hashes in.
  const ordered = last.map(
    (old) =>
      regions.find(
        (r) => r.domain === old.domain && r.offset === old.offset,
      ) as RecordedRegion,
  );
  return SequenceFile.parse({
    ...sequence,
    frames: [
      ...sequence.frames,
      {
        ...frameOf(description, ordered),
        patches: diffPatches(last, ordered),
      },
    ],
  });
}

/** The size the file would have on disk, for the 1 MB cap (spec §12.1). */
export const sequenceBytes = (sequence: SequenceFile): number =>
  Buffer.byteLength(serializeSequence(sequence));
