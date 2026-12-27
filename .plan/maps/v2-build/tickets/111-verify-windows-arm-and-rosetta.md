---
type: task
blocked_by: []
---

# Verify `windows-11-arm` with `setup-bun` and the Rosetta step on a dry run

## What to build

Surfaced by [`release.yml` and per-OS archives](./089-release-workflow.md). The `windows-11-arm` runner with `setup-bun`, and the Rosetta step for macOS, are unverified until CI runs. Trigger the `release.yml` dry run on the master branch, read the logs and fix what fails in the workflow.

## Acceptance criteria

- A dry run builds every target, including `windows-11-arm`, and uploads artifacts only.
- Any failing step is fixed in `release.yml` and the dry run is repeated until green.
- The report records the run link and what changed.

## Answer

Both are verified and `release.yml` needed no change. The [dry run](https://github.com/atendev/pokemon-memory-reader/actions/runs/48212380176) on `wayfinder/v2-build-master` at `cb193d6` built all six targets and smoked each one. `setup-bun` works on `windows-11-arm`, and the Rosetta step ran before the macOS x64 smoke. It uploaded artifacts only: "Create draft release" was skipped and no release exists for it. The master ran this itself, because child threads can't start CI.
