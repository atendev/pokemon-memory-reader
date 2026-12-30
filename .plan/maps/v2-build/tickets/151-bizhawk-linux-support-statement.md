---
type: grilling
blocked_by: []
assets: [../assets/151-bizhawk-linux-support-statement.md, ../assets/151-bizhawk-linux-support-statement-report.md]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T14:38:31Z
---

# Does v2.0 support BizHawk on Linux when the user adds LuaSocket?

## Question

Spec §4.12 says BizHawk on Linux is documented as unsupported if it ships no LuaSocket. It ships none, but [the Linux check](./146-bizhawk-on-linux-check.md) shows it works once LuaSocket is added. Decide what the docs and the app say.

## Done when

- [x] The decision is written as a spec amendment in `../assets/`.

## Answer

Yes. v2.0 supports BizHawk on Linux x64 when the user installs LuaSocket for Lua 5.4. [Amendment 151](../assets/151-bizhawk-linux-support-statement.md) holds the wording and the spec changes.

- **Support level.** Supported, with LuaSocket as a stated requirement, because the Linux check showed that one added package is enough. Excluded: "best effort", "unsupported", and shipping our own LuaSocket. (decided in auto mode)
- **Condition.** The claim waits for the owner's smoke test in [BizHawk bridge](./147-bizhawk-bridge.md), which must be on Linux. Only a cause in BizHawk or LuaSocket reopens this decision. (decided in auto mode)
- **App.** The BizHawk steps on the connection screen start with a Linux step that names the packages, and it always shows. The bridge's console message names the same packages. (decided in auto mode)
- **README.** A "BizHawk on Linux" part gives the requirement, the packages, what was tested and the copy alternative. (decided in auto mode)
- **Follow-ups.** One ticket for the texts and a Debian or Ubuntu check, and one to run the bridge on Windows, which nobody has done. (decided in auto mode)
