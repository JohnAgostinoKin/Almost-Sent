# Almost Sent: relatable comedy room

This rebuild follows the December 18 design brief. It replaces appended shock continuations with three complete, fictional discarded drafts from the original sender. It does not claim to reveal a real person's thoughts.

## Implemented

- Subtext and relationship extraction, including input safety classification.
- Four parallel persona calls, three candidates each: corporate cynic, dating realist, hyper-specific overthinker, deadpan. Relationship overrides prevent inappropriate workplace or romance inventions.
- A separate cadence editor, then a separate judge. Weighted selection: relatability 40%, specificity 30%, aesthetic polish 20%, non-cringe 10%. Invalid or missing safety/fit scores are rejected. Compact judge rows reduce output tokens; near-duplicate observations are rejected by the judge. Three distinct lanes preferred; no fake fallback output.
- Bounded 25-second default pipeline with abort and a response deadline. Each writer has a 4.5-second budget, allowing healthy lanes to continue when one provider call stalls. Model, per-stage timing, candidate count and target attainment are returned for measurement. The 2.5-second target is a goal, not an achieved SLA.
- Responsive three-card selection, copy, four 1080×1920 canvas themes, file sharing, PNG download and four-second typing/deletion video with a synthesized send chime. WebCodecs and a lazily loaded Mediabunny bundle encode 96 explicitly timestamped frames, avoiding background-tab recorder drift. H.264/AAC MP4 is selected when both codecs are supported; otherwise VP9/VP8 + Opus WebM is labeled accurately. No microphone/camera permission is needed.
- Signed seven-day card links with server-rendered OpenGraph PNG and a try-your-own CTA. The card contents travel inside the link. They are not encrypted; anyone with the link can view the card. Changing the signing key invalidates old links. Social-platform caches may outlive the link.
- Model prompts and pasted content are not written to the inbox or telemetry by the new endpoint. Phone/email masking runs before provider calls. It is best effort and does not remove names or all identifying details.
- The old `/api/draft` path forwards to the new engine. The old shock precompute schedule is removed. Existing contest and admin endpoints remain for historical entries; they are not promoted in the new UI.

## Configuration

The existing preview-scoped `LLM_API_KEY` is reused server-side. Default fast and writer model: `google/gemini-3.8-flash`, verified in the provider's model catalog on December 18, 2026. Override separately with `ROOM_FAST_MODEL` and `ROOM_WRITER_MODEL`. The four stages remain real calls when both use the same model.

Optional: `ROOM_BUDGET_MS` (3,000–25,000), `PUBLIC_APP_URL`, `SHARE_SIGNING_SECRET`. The share key otherwise derives its domain-separated signature from the existing server API key. No credentials belong in the browser. Strict structured JSON is parsed and validated; provider reasoning fields are never used as output. Provider endpoints must support JSON response format and reject data collection.

Run `npm ci`, `npm test`, `npm run build`. Use `npm run dev` for a local server with functional API routes. `dist/` contains only public assets, while Vercel builds the root `api/` functions.

## Evaluation

`bake/room-archetypes.json` contains 50 fictional social-text scenarios with editorial tension notes. They are test inputs, not a validated viral corpus or owner-approved joke examples. `npm run benchmark:room -- --url https://YOUR-PREVIEW --limit 5` captures every first attempt, timing and all three selected results. Set `VERCEL_BYPASS_TOKEN` only in the process environment when testing a protected preview. It is not written to the report. Larger runs pause after each six requests to respect the endpoint's rate guard.

Human taste and actual share behavior must be measured separately from the model judge's score. The UI deliberately does not display a made-up probability of going viral. The score and explanation are editorial outputs.

## Deferred activation

Payments remain deferred under the owner's previous instruction. All available styles and video exports are free in this preview; there is no fake checkout, paid unlock or three-per-day entitlement claim. A durable daily quota, checkout credentials, webhook verification and paid entitlements must be implemented and tested before enabling the monetization section of the brief. The current 8-per-minute guard is per running instance, not a durable global quota.

Production is not updated by this development branch. Release requires review of the actual generated work, latency and mobile sharing on the owner's devices.

## References

- OpenRouter response format: https://openrouter.ai/docs/guides/features/structured-outputs
- Model catalog: https://openrouter.ai/api/v1/models
- Mediabunny file writing: https://mediabunny.dev/guide/writing-media-files
- Canvas and audio sources: https://mediabunny.dev/guide/media-sources
