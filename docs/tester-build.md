# Outside tester build

The current tester build uses `shock-direct-v7`: five short, profane, gross, raunchy, shock and roast/deranged alternatives, from the original sender. Target 3–9 words, hard limit 14. The situation dropdown is removed; generation, sender verification and repair infer context only from the sent text. Card style is visual only. The model and creative direction remain the same; archived Round 3 results still describe v6, and no missing owner ratings have been inferred.

Preview/local builds set `TESTING = true`; production build output explicitly writes false. Testers see one result first and can reveal all five sequentially and export every image/video without spending tokens. The existing token demonstration is retained for production-mode output. No charges or purchase flow.

The eyebrow is “THE THINGS THEY BACKSPACED.” The 18+ badge is next to the app wordmark and appears on exported cards/video. The PWA name includes 18+. Generation still requires the 18+ acknowledgment. Privacy, fiction/sharing notices and house rules remain linked; the original contest terms are retained under `/rules#contest-terms`. Tester feedback is explicitly separate from contest entries.

## Feedback

Every live result has optional impact (0–4), share intent, failure flags and a 400-character note. Nothing is selected by default. The disclosure explains exactly what Send feedback submits. Examples are not rateable. The form waits for an acknowledged database insert; a failure leaves choices available for retry. Feedback choices survive switching among drafts while the page is open, but are not promised to survive reload. No exported ratings file is required.

`api/feedback.js` accepts only same-origin POSTs, bounds the body, rate-limits each instance, validates explicit answers, and verifies a seven-day signature binding the original text, exact draft, request ID, draft ID, position, lane, engine and model. It masks common contacts in notes. It does not accept replacement source text from the client, log the submitted text, or expose database credentials. The signature is purpose-separated from share-card links.

The existing Almost-Sent Supabase `public.events` table stores `event = 'shock_feedback'`; no schema migration is needed. A stable UUID derived from browser/request/draft is used with `ON CONFLICT DO NOTHING` behavior, making uncertain-response retries idempotent. The first accepted rating for a browser/draft wins. The random browser ID is not an authenticated identity, and the rate limiter is per instance; this is a small tester cohort, not robust anti-abuse infrastructure.

Review feedback through the existing connected database. Exclude records with the exact QA note prefix `QA verification` from audience results. Do not count test records as opinions. Separate first-reveal results (`meta.position = 1`) from later reveals; report the number of ratings and distinct browser IDs. Share intent is not an observed share or proof of virality.

## Smoke check

The phone layout uses text entry → results and reveal actions → share preview. Optional tester feedback follows the reveal controls. `assets/experience.css` defines the single-column baseline and adds a desktop column at 960px. Text inputs use at least 16px type, primary controls are at least 48px tall, and safe-area spacing is included. Submission dismisses the text keyboard; Share card is the main export action. `/review/mobile.html` provides 320/390/430/768px iframe layout checks on previews only; it does not emulate a phone keyboard or native sharing.

1. Open the supplied preview access link in a fresh browser session.
2. Confirm adult acknowledgment, eyebrow, 18+ wordmark, Privacy and House rules.
3. Confirm there is no situation dropdown. Generate an everyday fictional text; confirm five same-sender drafts appear sequentially, all free. Examples, resubmission and card-style changes must work without a context control.
4. Rate one result and wait for the received message. Verify its `shock_feedback` database row before claiming feedback works.
5. Send the same request twice to check duplicate prevention; confirm a failed save is not labeled received.
6. Save a story image; confirm the 18+ badge and fictional-draft label. Test native sharing and video on testers’ actual phones.

Preview deployment protection stays enabled. The tester entry link grants scoped temporary access. Direct card-link copying is hidden in the tester UI because someone receiving that link may lack preview access; image and video sharing remain available. Main/production are not changed by publishing this tester branch.
