# Almost Sent: direct shock generation

The owner's December 18 clarification supersedes the original relatable-comedy pipeline. [The creative contract](product-direction.md) is the product baseline.

## Current generation route

One server-side generation call reads the input and produces five short candidates across shock, roast, gross, deranged and raunchy lanes. The generator places its strongest three first. Code validates the payload and retains the first three usable, distinct lanes. There is **no separate extractor, editor, comedy judge, numerical quality score, or model explanation**. This is generator ordering, not an independent quality assessment.

The response retains the three-card UI contract and signed share URLs. `engine_version` is `shock-direct-v2`; `model_calls` is 1. The input is capped at 300 characters; drafts at 18 words and 180 characters. Normalization preserves profanity. Overlong drafts are rejected rather than truncated mid-punchline. Fewer than three valid outputs produces an explicit error, never an unlabeled sample fallback.

Default model: `google/gemini-3.8-flash`, using the existing server-side `LLM_API_KEY`. `ROOM_WRITER_MODEL` overrides it. `ROOM_FAST_MODEL` and legacy judge/model variables do not affect this route. `ROOM_BUDGET_MS` defaults to 12 seconds and is clamped to 3–25 seconds. Abort and a response race bound a stalled provider. Provider private reasoning is never parsed or shown.

Input contact masking, crisis handling, per-instance 8-per-minute rate limiting and same-origin checks remain. Requests and drafts are not persisted to the legacy inbox or application logs. Operational logging contains timings, call counts and error codes. The model response still carries a content classification; removing the comedy judge does not remove content boundaries.

## Sharing and exports

The existing four 1080×1920 story styles, native file sharing, copy, signed seven-day share pages, dynamic 1200×630 OpenGraph images and four-second typing videos remain. Explicit WebCodecs timestamps produce 96 video frames. H.264/AAC MP4 is used where supported; otherwise the UI labels the WebM fallback. Changing a card while exporting discards the stale video. No microphone or camera permission is needed.

Public card links contain the original text and generated draft, are signed rather than encrypted, and can be viewed by anyone with the link. `SHARE_SIGNING_SECRET` optionally supplies a dedicated key; otherwise a domain-separated key derives from the server model key. `PUBLIC_APP_URL` optionally fixes the origin; previews default to `VERCEL_URL`.

## Development and review

Run `npm ci`, `npm test`, `npm run build`, then `npm run dev`. The build copies public assets only, including a lazily loaded video library. The local `/__preview/mobile?width=390` page is a development-only layout fixture.

`bake/room-archetypes.json` supplies 50 fictional test inputs. `npm run benchmark:room -- --url https://YOUR-PREVIEW --limit 5` tests one input per context first and retains every first attempt. Model output is not an owner-approved joke. [Previous pipeline measurements](preview-review.md) are historical and do not describe this version.

Payments remain deferred. The rate guard is not a durable daily quota or global spending cap. Production is unchanged while the branch is under review. Real-device native sharing and supported-device MP4 remain release checks.
