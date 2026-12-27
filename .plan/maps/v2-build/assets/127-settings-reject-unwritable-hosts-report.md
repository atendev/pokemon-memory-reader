# Decision report: Does the settings schema reject mGBA and BizHawk host names and wildcards?

Ticket: [127](../tickets/127-settings-reject-unwritable-hosts.md). Type: grilling, auto mode. Gates: the wayfinder-runner's own (the repo defines no ticket loop). The council approved in round 2 (auto, full mode): claude 8, gemini 10, gpt 9.

## Facts found

- `internal/src/config.ts`: `host = z.string().min(1)`. One `endpoint` shape covers mGBA, RetroArch and BizHawk. `walk()` checks each leaf key on its own. A bad value logs a warning and that key falls back to its default (spec §9.4).
- `server/src/config-save.ts`: `settingsPatchSchema` reuses `shape.adapters.shape.mgba` for all three adapters. Saves deep-merge the patch over the raw file.
- `server/src/cli.ts`: there is no adapter-host flag. `--host` and `--port` are for the program's own server.
- `bridges/src/build.ts`: `isWildcard`, `hostRejection` and `checkSettings`. The file also imports `.lua` text. `SHIMS` holds mGBA only.
- Spec §4.1 (line 111) and §9.2 (~line 790) already say the schema rejects names and wildcards for the bridge hosts. The spec never mentions `scriptRejected`.

## Decisions

Questions and recommendations came from the main thread. The grilling subagent (sonnet) answered them and took every recommendation in round 1. It raised no new open questions, so one round covered it.

| # | Question | Options | Choice | By |
| --- | --- | --- | --- | --- |
| 1 | Should the schema reject them? | (a) yes, mGBA and BizHawk only, in `configSchema`; (b) PUT only; (c) no, amend the spec | (a) | main thread recommended, grilling subagent accepted |
| 2 | What happens to a `config.json` that already holds one? | (a) §9.4 per-key fallback with a warning, saves allowed; (b) refuse saves; (c) keep it and rely on `scriptRejected` | (a) | same |
| 3 | What happens to a flag that holds one? | (a) no flag exists, and a future one must use the same field schema; (b) add a flag | (a) | same |
| 4 | What happens to ticket 122's `scriptRejected`? | (a) keep everything; (b) remove everything; (c) remove the wire field and viewer note, keep `checkSettings` and the `main.ts` guard | (c) | same |
| 5 | Where does the shared check live? | (a) `internal/`; (b) import from `build.ts`; (c) new `bridges/src/host.ts` | (c) | same |
| 6 | What reason text should the refusal give? | (a) two messages, one per rejection kind; (b) one message | (a) | same |
| 7 | Should the viewer check the host before sending? | (a) no, show the server's refusal; (b) mirror the check | (a) | same |

The grilling subagent added these notes, and the answer carries them:

- The PUT patch schema must use each adapter's own shape.
- Ticket 122's tests must go along with `scriptRejected`.
- `bridges/` must not import `internal/`.
- The build ticket needs a test for a file holding `0.0.0.0`.

## Audit

- Round 1: gemini APPROVE 9, gpt APPROVE 9, claude APPROVE 8 with three minor problems, all fixed:
  - The RetroArch no-bridge claim had no evidence. The answer now cites `SHIMS` in `build.ts`.
  - The fallback to loopback was silent. The answer now says the startup warning is the only signal.
  - `internal/` would gain a new dependency on `bridges/`. The answer now names it and how the import is done.
- Round 2 (confirming, after the fixes): gemini APPROVE 10, gpt APPROVE 9, claude APPROVE 8 with one minor problem.

**Declined (1):** claude seat, round 2: the claim that "BizHawk's comes later" is unsourced. Declined because the map's Notes "Build order" puts BizHawk after Gen 1 and Gen 2.

## Skipped gates

- Commit gate: no question to the user. Under wayfinder-master, the child always commits.
- CI: skipped. The master runs CI on the merged batch.

## Surfaced

- **Reject bridge host names and wildcards in the settings schema** (task, blocked by this ticket). Build the answer:
  - add `bridges/src/host.ts`;
  - make the mGBA and BizHawk endpoint schemas strict;
  - give the PUT patch schema per-adapter shapes;
  - write the two reason messages;
  - remove `scriptRejected` from `/adapters`, the viewer and their tests;
  - keep `checkSettings` and the `main.ts` guard.

  Its tests:
  - a file with `0.0.0.0` or `mypc.local` warns, falls back to `127.0.0.1` with the port kept, and still allows saves;
  - PUT refuses both kinds with the right message;
  - RetroArch still accepts a host name.
