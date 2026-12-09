# Fixtures and goldens

One folder per profile ID. A plain fixture is `<slug>.fixture.json` with `<slug>.expected.json`. A sequence is `<slug>.sequence.json` with `<slug>.sequence.expected.json`. A slug names one form or the other.

- `bun run fixture:capture <profile-id> <slug>` writes a plain fixture and its draft golden (`.expected.draft.json`).
- `bun run fixture:capture <profile-id> <slug> --append` starts a sequence at frame 0, then adds one patch frame per run and rewrites the draft for every frame. It refuses, writing nothing, when the declared regions differ from frame 0's, `--anonymize` disagrees with the file, the file would pass 1 MB, or an approved sequence golden exists.
- `bun run fixture:approve <profile-id> <slug> --verified <path,...>` promotes the draft. A sequence golden's paths start with a frame, such as `frames[2].battle.active`. It refuses when the approved golden exists, a path is not in the golden, a path names a ROM-dependent null, or a path names a field `--anonymize` rewrote.

**Agents never run `fixture:approve`, and never edit or regenerate a committed golden.** Only the owner confirms values against the game and promotes a draft. The coverage guard fails a committed draft.

A sequence file holds only real captures. A frame no game state makes, such as the invalid intro frame, is built at replay time by `test/support/mutated-frames.ts` and never written to disk.
