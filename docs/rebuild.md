# Almost Sent: direct shock generation

The owner's December 18 clarification supersedes the original relatable-comedy pipeline. [The creative contract](product-direction.md) is the product baseline.

## Current generation route

One server-side generation call produces five short candidates across shock, roast, gross, deranged and raunchy lanes. The brief explicitly requires raw vulgarity, strong profanity naturally embedded in at least three drafts, genuinely disgusting gross material and crude adult innuendo. This is a writing target, not a code-level swear quota. Keep the filthy core and stop at its payoff; no insult pasted onto the end.

The writer receives a shuffled `writing_order` and returns a separate `reveal_order` containing each lane exactly once, strongest to weakest. Code validates the complete ranking and applies it only after all five drafts pass sender verification and any bounded role repair. Missing/duplicate/unknown/partial rankings fail instead of silently defaulting to category order. The writing order is not a guarantee of diverse winners, and the writer's choice is not an independent quality score. There is **no additional comedy judge, tone editor, or model call** for ranking.

The API returns five candidates and signed share URLs. `engine_version` is `shock-direct-v7`; `model_calls` is normally 2 and at most 4. The input is capped at 300 characters; drafts target 3–9 words with hard ceilings of 14 words and 180 characters. Normalization preserves profanity and punctuation. Overlong drafts are rejected rather than truncated. A narrow sender check still covers every candidate, including the selected lead. No arbitrary profanity-based reordering or automatic insulting suffix is applied. See [the owner feedback and experiment history](shock-quality-review.md).

Generation uses only the sent text for situational context. The browser sends `{text}`; the situation dropdown and its model hint have been removed. Legacy `context_hint` and `platform_format` fields are ignored, so already-open older clients still work without steering generation. Writing, sender verification and any repair receive the same text-only scene. Card style affects exports only.

Default model: `google/gemini-3.8-flash`, using the existing server-side `LLM_API_KEY`. `ROOM_WRITER_MODEL` overrides it. `ROOM_FAST_MODEL` and legacy judge/model variables do not affect this route. `ROOM_BUDGET_MS` defaults to 20 seconds and is clamped to 3–25 seconds. Abort and a response race bound a stalled provider. Provider private reasoning is never parsed or shown.

Input contact masking, crisis handling, per-instance 8-per-minute rate limiting and same-origin checks remain. Requests and drafts are not persisted to the legacy inbox or application logs. Operational logging contains timings, call counts and error codes. The generation response still carries a content classification; removing the comedy judge does not remove content boundaries.

## Sharing and exports

The existing four 1080×1920 story styles, native file sharing, copy, signed seven-day share pages, dynamic 1200×630 OpenGraph images and four-second typing videos remain. Explicit WebCodecs timestamps produce 96 video frames. H.264/AAC MP4 is used where supported; otherwise the UI labels the WebM fallback. Changing a card while exporting discards the stale video. No microphone or camera permission is needed.

Public card links contain the original text and generated draft, are signed rather than encrypted, and can be viewed by anyone with the link. `SHARE_SIGNING_SECRET` optionally supplies a dedicated key; otherwise a domain-separated key derives from the server model key. `PUBLIC_APP_URL` optionally fixes the origin; previews default to `VERCEL_URL`.

## Development and review

Run `npm ci`, `npm test`, `npm run build`, then `npm run dev`. The build copies public assets only, including a lazily loaded video library. The local `/__preview/mobile?width=390` page is a development-only layout fixture.

`bake/room-archetypes.json` supplies 50 fictional test inputs. `npm run benchmark:room -- --url https://YOUR-PREVIEW --limit 5` samples across the historical fixture groups and retains every first attempt. Both benchmark and review-capture scripts send only the text; historical context labels remain archival metadata and are not sent to the model. Model output is not an owner-approved joke. [Previous pipeline measurements](preview-review.md) are historical and do not describe this version.

The public beta makes all reveals and cards free; the demo-token code below is retained but inactive. See [public beta release](public-beta.md). The rate guard is not a durable daily quota or global spending cap. The owner has authorized public beta launch. Real-device native sharing and supported-device MP4 remain release checks.

## Historical demo-token flow (inactive during public beta)

The first ranked result appears immediately. “One more · free” reveals the second, then each remaining reveal uses one demo token. All five category names remain visible; only revealed text enters the rendered page. Revealed drafts can be revisited freely. Re-submitting the same normalized text in the same page restores its round instead of regenerating free extras.

The first exported card per text is free, regardless of which revealed draft is chosen. Each different draft's card costs one demo token afterward. All styles, PNG, signed link, video and repeated exports of an unlocked card are included. Previews and copying revealed text do not debit tokens. A separate confirmation shows the exact cost before a token unlock; canceling it changes nothing. Once a card is unlocked it stays available even if the native share sheet is dismissed. A failed video render happens before the unlock/debit.

This is explicitly a **demo**, starting with five free test tokens and a labeled free-refill button. There is no checkout, payment processor, currency price or real charge. The balance uses browser localStorage. Round progress and card entitlements are in memory and reset on reload. This flow is not suitable for accepting money: the full API response contains all five drafts and share URLs, and browser state is user-editable. It is a reviewable interaction prototype, not a secure paywall.

Before real sales: choose the token pack price and allowance policy; connect account identity and checkout; fulfill verified payment webhooks into a durable server ledger; store rounds server-side and release only entitled drafts/links; enforce atomic, idempotent spending with recovery across reloads/devices. Screenshots of visible content cannot be prevented. Do not deploy a client-only token balance as a paid wallet.

## Original sender contract

All candidates belong to the person who sent the pasted text, addressed to the same recipient, before that text was sent. “One more” selects another already-generated candidate; it never appends a conversation message. Explicit scene data and contrast examples fix asker/answerer, apologizer/complainant and third-party ownership.

The `perspective` stage returns only an id and `same_sender`, `recipient_reply` or `unclear` for every candidate. Code rejects missing, duplicate, unexpected or invalid verdicts. Any role failure gets one `repair` call restricted to those ids/lanes. Retained candidates are unchanged. Replacements are checked again; a failed, uncertain, malformed or timed-out check fails the round before results or signed links leave the API. No token is charged for a failed generation. There is no unlimited retry loop.

`ROOM_PERSPECTIVE_MODEL` optionally selects the verifier; it defaults to the current writer model at temperature zero. One shared 20-second default deadline bounds the whole sequence (environment override still applies). The added check increases latency and model cost. The old sub-2.5-second figures describe prior versions, not this one.

Successful responses include `perspective_contract: original_sender_before_sent_message_v1` and each result carries `speaker_role: original_sender` and `perspective_checked: true`. The browser requires these for live rounds, including free and token reveals. Written examples are separately labeled and manually authored. Existing already-open old pages must be refreshed to use the new contract.

Tests exercise a wrong-speaker second reveal, bounded repair/recheck, uncertain roles, malformed verdicts, invalid repairs, timeouts, API non-disclosure and browser rejection of old/unverified rounds. `bake/sender-perspective-cases.json` provides seven role regressions, including the owner-reported breakup example. These checks reduce a semantic model failure; model verification is not a mathematical guarantee of perspective accuracy.
