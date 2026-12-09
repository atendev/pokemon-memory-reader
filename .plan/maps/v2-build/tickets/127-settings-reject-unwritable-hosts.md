---
type: grilling
blocked_by: []
claimed_by: wfm-v2-build-master-1796784101
---

# Does the settings schema reject mGBA and BizHawk host names and wildcards?

## Question

Surfaced by [Tell the owner when the mGBA endpoint can't be written into a script](./122-mgba-endpoint-unwritable-notice.md). Spec §4.1 says these hosts are rejected, but the settings schema accepts them. Rejecting them at save would make the `scriptRejected` note unreachable from a settings save. Should the schema reject them, and if so what happens to a `config.json` or flag that already holds one?

## Answer

Yes. The settings schema rejects host names and wildcards for `adapters.mgba.host` and `adapters.bizhawk.host`, as spec §4.1 and §9.2 already say. `adapters.retroarch.host` stays any non-empty string, because the program connects to RetroArch's own command port and writes no bridge for it (`bridges/src/build.ts` has shims for mGBA only, and BizHawk's comes later).

- **Where.** In `configSchema` (`internal/src/config.ts`), so the `config.json` load and `PUT /settings` share one rule. `settingsPatchSchema` (`server/src/config-save.ts`) today reuses the mGBA endpoint shape for all three adapters; it must take each adapter's own shape.
- **One check.** `isWildcard` and `hostRejection` move out of `bridges/src/build.ts` into a new `bridges/src/host.ts` that imports only `node:net`. `build.ts`, the server and `internal/src/config.ts` import it from there, by relative path as `server/src/bridges.ts` already imports `bridges/src/build.ts`. That makes `internal/` depend on `bridges/` for the first time, so `bridges/` must never import `internal/`.
- **Reason text.** Two messages keyed by the rejection kind: `must be an IP address, not a host name` and `must be a specific address, not a wildcard like 0.0.0.0 or ::`.
- **A `config.json` that already holds one.** The §9.4 per-key fallback: one warning naming the key, the value and the reason, the default `127.0.0.1` for that host only, the port kept. The file is untouched and saves stay allowed, because saves merge over the raw file. The bad value stays in the file until the owner changes it, and a refused save would block that fix. The startup warning is the only signal: a hand-edited name such as `mypc.local` quietly becomes loopback, and a remote mGBA then never connects. That matches every other bad value under §9.4.
- **A flag that holds one.** No adapter-host flag exists (`server/src/cli.ts` has `--host` and `--port` for the program's own server only). Any future adapter-host flag must pass the same field schema.
- **The viewer.** No client-side copy of the check. The Settings form shows the server's refusal message, as for every other refused field.
- **Ticket 122's work.** Settings can no longer reach `scriptRejected`. Remove the wire field from `/adapters` (`internal/src/adapters-route.ts`, `server/src/adapter/selector.ts`), the viewer note and its copy (`SettingsScreen.tsx`, `ConnectionScreen.tsx`), and their tests. Keep `checkSettings` throwing in the bridge builder, since it guards Lua source generation at its own layer, and keep the `main.ts` guard so startup never exits on such a host.

Excluded: changing the spec (it was right; §9.4 already covers the file fallback), and building the change here. The build is a surfaced task ticket. [Report](../assets/127-settings-reject-unwritable-hosts-report.md).

Timing: wall 6m, active 4m, user 0s, wait 1m, blocked 0s | setup 1m, grill 49s, audit 3m (2 rounds) | tools 56 (6 subagent) | limits 0, compactions 0, handoffs 0 | ctx peak 120k | cost $2.05 opus-5-5 + $0.01 haiku-5-5 + $0.11 sonnet-5-5
