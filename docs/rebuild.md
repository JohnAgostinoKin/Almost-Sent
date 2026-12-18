# Almost Sent: direct shock generation

The owner's December 18 clarification supersedes the original relatable-comedy pipeline. [The creative contract](product-direction.md) is the product baseline.

## Current generation route

One server-side generation call reads the input and produces five short candidates across shock, roast, gross, deranged and raunchy lanes. The generator orders all five strongest first. Code requires five valid, distinct lanes, leads with the highest-ranked candidate containing uncensored profanity, and retains every category. The remaining four keep their relative generator order. The prompt requests profanity in at least three candidates; code does not reject an otherwise complete round just for missing that quota. There is **no separate extractor, editor, comedy judge, numerical quality score, or model explanation**. This is generator ordering with a profanity-presence check, not an independent quality assessment.

The API returns all five candidates and signed share URLs. The preview UI reveals one at a time. `engine_version` is `shock-direct-v3`; `model_calls` is 1. The input is capped at 300 characters; drafts at 18 words and 180 characters. Normalization preserves profanity, commas, apostrophes and sentence punctuation. Overlong drafts are rejected rather than truncated mid-punchline. Fewer than five valid outputs or no profane candidate produces an explicit error, never an unlabeled sample fallback.

Default model: `google/gemini-3.8-flash`, using the existing server-side `LLM_API_KEY`. `ROOM_WRITER_MODEL` overrides it. `ROOM_FAST_MODEL` and legacy judge/model variables do not affect this route. `ROOM_BUDGET_MS` defaults to 12 seconds and is clamped to 3–25 seconds. Abort and a response race bound a stalled provider. Provider private reasoning is never parsed or shown.

Input contact masking, crisis handling, per-instance 8-per-minute rate limiting and same-origin checks remain. Requests and drafts are not persisted to the legacy inbox or application logs. Operational logging contains timings, call counts and error codes. The model response still carries a content classification; removing the comedy judge does not remove content boundaries.

## Sharing and exports

The existing four 1080×1920 story styles, native file sharing, copy, signed seven-day share pages, dynamic 1200×630 OpenGraph images and four-second typing videos remain. Explicit WebCodecs timestamps produce 96 video frames. H.264/AAC MP4 is used where supported; otherwise the UI labels the WebM fallback. Changing a card while exporting discards the stale video. No microphone or camera permission is needed.

Public card links contain the original text and generated draft, are signed rather than encrypted, and can be viewed by anyone with the link. `SHARE_SIGNING_SECRET` optionally supplies a dedicated key; otherwise a domain-separated key derives from the server model key. `PUBLIC_APP_URL` optionally fixes the origin; previews default to `VERCEL_URL`.

## Development and review

Run `npm ci`, `npm test`, `npm run build`, then `npm run dev`. The build copies public assets only, including a lazily loaded video library. The local `/__preview/mobile?width=390` page is a development-only layout fixture.

`bake/room-archetypes.json` supplies 50 fictional test inputs. `npm run benchmark:room -- --url https://YOUR-PREVIEW --limit 5` tests one input per context first and retains every first attempt. Model output is not an owner-approved joke. [Previous pipeline measurements](preview-review.md) are historical and do not describe this version.

The demo-token flow below is implemented; real purchases remain disconnected. The rate guard is not a durable daily quota or global spending cap. Production is unchanged while the branch is under review. Real-device native sharing and supported-device MP4 remain release checks.

## Progressive reveals and demo tokens

The first ranked result appears immediately. “One more · free” reveals the second, then each remaining reveal uses one demo token. All five category names remain visible; only revealed text enters the rendered page. Revealed drafts can be revisited freely. Re-submitting the same normalized text/context in the same page restores its round instead of regenerating free extras.

The first exported card per text is free, regardless of which revealed draft is chosen. Each different draft's card costs one demo token afterward. All styles, PNG, signed link, video and repeated exports of an unlocked card are included. Previews and copying revealed text do not debit tokens. A separate confirmation shows the exact cost before a token unlock; canceling it changes nothing. Once a card is unlocked it stays available even if the native share sheet is dismissed. A failed video render happens before the unlock/debit.

This is explicitly a **demo**, starting with five free test tokens and a labeled free-refill button. There is no checkout, payment processor, currency price or real charge. The balance uses browser localStorage. Round progress and card entitlements are in memory and reset on reload. This flow is not suitable for accepting money: the full API response contains all five drafts and share URLs, and browser state is user-editable. It is a reviewable interaction prototype, not a secure paywall.

Before real sales: choose the token pack price and allowance policy; connect account identity and checkout; fulfill verified payment webhooks into a durable server ledger; store rounds server-side and release only entitled drafts/links; enforce atomic, idempotent spending with recovery across reloads/devices. Screenshots of visible content cannot be prevented. Do not deploy a client-only token balance as a paid wallet.
