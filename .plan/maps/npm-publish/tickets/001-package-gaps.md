---
type: grilling
blocked_by: []
claimed_by: claude (atendev)
claimed_at: 2026-12-31T10:17:15Z
---

# How are the package gaps fixed?

## Question

Gaps found on 2026-12-30: `get` can't fetch one PC box though the app serves `/api/v2/boxes/:n`. There is no timeout or cancel option. The README's OBS example loads from npm's mirror, so it fails until publish. The beta.1 release notes are placeholders. A comment in `schemas.ts` says `bag` and `boxes` are still to come.

## Done when

- [ ] Each gap has a decided fix or is ruled out.
- [ ] New public names and their behaviour are written down.

## Answer

Decided by the user on 2026-12-31. All names are in `/client`.

1. **One box.** `getBox(n, options?)` returns a `Box` from `GET /api/v2/boxes/:n`. `n` is a number counted from 0. With `validate`, the answer is checked against the `Box` schema. `get` still takes only topic names.
2. **Named helpers.** Add `getPlayer`, `getBag`, `getBattle` and `getBoxes` beside `getStatus` and `getParty`, one per topic, as spec §10 says. This gap was found while working the ticket.
3. **Cancel and time limit.** `ClientOptions` gains `signal?: AbortSignal`, honoured by `get` and every named helper. A time limit is `AbortSignal.timeout(ms)`. No `timeoutMs` option and no default limit.
4. **Cancelled error.** A new `PmrApiError` kind, `aborted`, for any request whose signal aborted, whether before the answer or while its body was being read. `cause` holds what `fetch` threw, so a time limit and a manual cancel can be told apart.
5. **`subscribe`.** It does not take `signal`: `SubscribeOptions` leaves it out of the type. `close()` stays the one way to stop.
6. **Missing box.** When an error answer carries the app's error body, `PmrApiError` fills `code` and `status` from it. So `getBox(99)` gives kind `http`, `httpStatus` 404 and `code` `not_found`. A 503 stays `unavailable`. The doc comments on `code` and `status` change to match.
7. **OBS example.** The README pins the exact version, `@2.0.0-beta.1`, updated at each pre-release, and goes back to `@2` at `2.0.0`. `@2` alone never matches a pre-release.
8. **Release notes.** The last build task before release drafts the beta.1 section of `api/CHANGELOG.md`, after the fixes are in, and the user approves it.
9. **Stale comment.** Remove the "`bag` and `boxes` still to come" wording in `api/src/schemas.ts` and its copy in `api/src/types.ts`. No behaviour changes.
10. **README.** The `/client` description in `api/README.md` lists `getBox`, the four new helpers, `signal` and the `aborted` kind.

Excluded: `get("boxes/0")`, only two named helpers, `timeoutMs`, a default time limit, closing a subscription by signal, reporting a cancel as `network`, and `@next` in the README.
