# Amendment: sequence fixtures and draft approval

Ticket 130. Amends spec §12.1, §12.4 and §12.5. Decided with the owner in a grilling session in the master thread (no council).

## Sequence file: `<slug>.sequence.json`

- Metadata matches a plain fixture: profile ID, data format, emulator and version, adapter name, capture tool version, capture date, `anonymized`, description.
- `frames` is an ordered list. Each frame has a `description` and a `sha256` of the full reconstructed region set after the frame applies.
- Frame 0 holds `regions` in full, in the plain fixture shape. Every later frame holds `patches: [{ domain, offset, length, bytes }]`, with `bytes` in base64. A frame with no patches is allowed (a tick that must change nothing).
- A patch lies inside frame 0's regions. A sequence never adds a region. A new region set is a new slug.
- Replay applies each frame's patches to the previous frame's state. A `sha256` mismatch fails the load.
- The file holds only real captures. The invalid intro frame, and any frame no game state makes, is built by a test helper that copies a real frame and mutates it at replay time (spec §12.5's mutation helpers). Mutated frames are never written to disk.
- Cap: 1 MB (spec §12.1), checked by the default suite and by `--append`.

## Sequence golden: `<slug>.sequence.expected.json`

- Shape: `{ frames: [{ resources }], verified: string[] }`. One `resources` entry per frame, deep-compared like a plain golden.
- `verified` paths start with a frame index and use `diffValues` path syntax, for example `frames[2].battle.active`. Plain goldens keep their paths. One guard rule covers both.
- The golden is a separate file, not nested in the frames file, so a recapture of bytes never touches the approved golden. This amends §12.5's wording that the expected state sits in `sequence.json`.
- The draft is `<slug>.sequence.expected.draft.json`.

## Replay

- `SliceAdapter` loads a sequence and starts on frame 0. A test calls `adapter.advance()` between ticks and decodes after each one. `advance()` past the last frame throws.
- A read outside the current frame's regions throws, as for plain fixtures.

## Capture: `--append`

- `bun run fixture:capture <profile-id> <slug> --append [--description <text>] [--anonymize] [--from-dump <domain>=<file>]`.
- With no existing sequence file it writes frame 0. Otherwise it reads the declared regions, diffs them against the last frame's state, adds the patches, and rewrites the draft golden for every frame.
- It refuses, leaving every file untouched, when the profile's declared regions differ from frame 0's, when `--anonymize` disagrees with the file's `anonymized`, when the new size would pass 1 MB (it prints the size and the cap and suggests a new slug), or when an approved sequence golden exists (the sequence it checked has changed, so the owner removes it first). The last refusal is the master's default, open to change in the build.
- `--anonymize` applies to every appended frame.

## Approval: `fixture:approve`

- `bun run fixture:approve <profile-id> <slug> --verified <path,...>` promotes a draft for a plain fixture or a sequence. It renames the draft, writes the `verified` list, and refuses when the approved file exists, a path is not in the golden, a path names a ROM-dependent null (the list the coverage guard from ticket 115 uses), or a path names a field the anonymizer rewrote.
- Only the owner promotes. Agents never run it, and the repo's agent docs say so. It writes no `approvedBy` or date.
- The coverage guard still fails a committed draft.

## Not decided

Exact patch merging (the byte gap under which two changed ranges join) is the build's call.
