---
type: grilling
blocked_by: []
claimed_by: wfm-v2-build-master-1796784101
---

# Does the settings schema reject mGBA and BizHawk host names and wildcards?

## Question

Surfaced by [Tell the owner when the mGBA endpoint can't be written into a script](./122-mgba-endpoint-unwritable-notice.md). Spec §4.1 says these hosts are rejected, but the settings schema accepts them. Rejecting them at save would make the `scriptRejected` note unreachable from a settings save. Should the schema reject them, and if so what happens to a `config.json` or flag that already holds one?
