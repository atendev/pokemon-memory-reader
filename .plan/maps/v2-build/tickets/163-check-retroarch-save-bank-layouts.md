---
type: task
blocked_by: [153]
claimed_by: wfm-v2-build-master-1798637185
claimed_at: 2026-12-30T15:05:06Z
---

# Check the RetroArch save bank layouts on a running RetroArch

## What to build

HITL. [The save bank work](./153-retroarch-gb-sram-size.md) was tested only against a fake RetroArch. Run Gen 1 on a real RetroArch with the mGBA, Gambatte and SameBoy cores and check what each shows for the saved boxes (see [the report](../assets/153-retroarch-gb-sram-size-report.md)).

## Done when

- [ ] Each core's result is recorded, and any wrong layout is fixed or ticketed.
