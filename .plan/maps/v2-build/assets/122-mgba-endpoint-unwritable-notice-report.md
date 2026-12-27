# Decision report: tell the owner when the mGBA endpoint can't be written into a script

Audit: council APPROVE in round 2. Claude 8, Gemini 9, GPT 9. One minor problem declined.
Gates: the runner's commit and CI gates were replaced by the wayfinder-master child rules.

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| What does `/adapters` carry? | A server-written sentence, or a reason code beside `endpoint.host` | `scriptRejected: "host_name" \| "wildcard" \| null`. The viewer writes the sentence, as it does for `problem`. | Implementer |
| What happens to `scriptStale` for a rejected host? | Force it false, or keep it and let the viewer pick | Kept. It stays true as a fact about the loaded script. The viewer shows the rejection in place of the reload note. | Implementer |
| Startup exited with an uncaught error on such a host in `config.json`. Fix here? | Leave it, or start without a script | Fixed. Without this the owner never sees the note after a restart. | Implementer |
| What is served after such a startup? | The old file on disk, or nothing | Nothing: `/bridges/mgba.lua` is 404 and the installed file is left alone. A live change still keeps serving the old script. | Implementer |
| Download steps on the connection screen | Keep, or hide while a host is rejected | Hidden, since no download would connect. | Implementer |
| Should the settings schema reject these hosts, as spec §4.1 says? | Do it here, or a new ticket | New ticket. It would make this ticket's note unreachable from a settings save. | Implementer |
| Startup catch swallowed every generation error | Keep, or skip only rejected hosts | Skip only rejected hosts. | Claude and GPT seats, round 1 |
| Fixing a host rejected at startup shows the reload note | Change the baseline, or keep | Kept. A new script was just written, so loading it is right. The seat dropped it in round 2. | Gemini seat, round 1 |

Declined (Claude seat, round 2): the startup warning names the host but not the reason. The `/adapters` note and the viewer carry the reason.

Evidence: `bun run typecheck` and `bun run lint` pass. `bun test`: 1725 pass, 1 known failure (system Lua 5.5). No emulator run.
