# almost sent.

## Current rebuild (December 2026)

The app generates five short, outrageous fictional discarded drafts through one generation call plus a sender-perspective check, showing the writer’s explicitly chosen strongest result first. All five reveals and share cards are free during public beta. Shock, roast, gross, deranged and raunchy comedy are the fixed creative direction. The current brief keeps the 14-word ceiling and restores profanity, disgusting details and crude adult innuendo. Category writing order is shuffled; a separate explicit reveal order controls which draft leads. There is no comedy judge or tone editor. All five drafts must pass the original-sender check; failed roles get one targeted repair and recheck before any reveal. Story images, browser video export and signed share cards remain. See the [creative contract](docs/product-direction.md).

Start here: [rebuild architecture, configuration and limitations](docs/rebuild.md).

The situation selector has been removed. Engine `shock-direct-v7` derives situational context only from the sent text; card style is purely visual. Older clients' context/platform fields are ignored. The five comedy lanes, brevity, vulgarity and original-sender check remain the creative contract.

The interface starts with a phone layout: text entry, results and reveal actions, then the card preview. Optional feedback follows the reveal button. Desktop adds a second column at 960px. Preview-only `/review/mobile.html` checks narrow layouts; real-device keyboard and native sharing still need phone testing.

```bash
npm ci
npm test
npm run build
npm run dev
```

Set `LLM_API_KEY` in the server environment for live generation. Without it, only explicitly labeled examples are available. There is no silent mock fallback. The default model is `google/gemini-3.8-flash`; `ROOM_WRITER_MODEL` can override it. `npm run dev` reads process environment variables; load a local environment file explicitly with `node --env-file=.env scripts/dev.js` if needed.

The sub-2.5-second target must be verified against actual provider timings. The public beta is free, with no purchases or account requirement. See [public beta release and traction counts](docs/public-beta.md).

---

## Owner shock-quality review

Preview builds include `/review/index.html`, with 25 fixed common-text scenarios from `bake/shock-rating-inputs.json`. Each batch sends them once to a versioned live preview; the current raw responses are preserved in `bake/shock-rating-batch.json`. The v4 baseline is archived in `bake/archive/shock-2026-12-18-01.json`, and its exact owner ratings are in `bake/owner-feedback/shock-2026-12-18-01.json`. See [the feedback and revision](docs/shock-quality-review.md). The page shows the first returned candidate, without manual selection or rerolls. This is a qualitative sample, not evidence of population-wide success.

The round selector retains the original results and Round 2 while Round 3 tests the restored vulgar voice and explicit reveal order. Each round keeps its own browser-saved ratings. The two texts used as editing examples are labeled in later rounds.

Rate impact from 0 (Nothing) to 4 (Jaw-drop), mark whether you would share it, and optionally add reactions, failure flags, or an edit. No ratings are prefilled. Progress stays in the same browser and can be exported at any point as JSON, CSV, or chat text. JSON retains every candidate and failed request with the original text and generation metadata. CSV neutralizes formula-like cells for spreadsheet safety; JSON retains the exact text.

The review is not linked from the public app, makes no generation calls, and is excluded when `VERCEL_ENV=production`. Preview deployment protection still controls access; the review page is not a separate authentication system. Production builds remove stale generated review assets. Local development serves the same page at `/review/index.html`.

## Historical implementation notes (superseded by the rebuild above)

the draft they never sent.

One page. One paste. One invented deleted draft.

This is fiction. It does not open anyone's phone.

## Stack

- `index.html` — the whole site
- `api/draft.js` — Vercel serverless function
- OpenRouter for the model. No key? It still runs on built-in mocks so you can design.

## Local

```bash
npm i -g vercel
cp .env.example .env
# paste LLM_API_KEY
vercel dev
```

Open http://localhost:3000

Without Vercel:

```bash
npx serve .
```

The page will load. `/api/draft` only works with `vercel dev` or after deploy.

## Deploy to almostsent.app

1. Push this folder to a GitHub repo.
2. Import the repo in Vercel.
3. Add env var `LLM_API_KEY` (and `WILDCARD_MODEL`/`JUDGE_MODEL` once
   you've picked them — see `.env.example` and `npm run bake`).
4. In the domain registrar, point `almostsent.app` to Vercel.
5. In Vercel → Project → Domains → add `almostsent.app`.

## Prompt quality

The product lives or dies in `lib/prompt.js` (`LANES`, `buildPrimaryPrompt`/
`buildWildcardPrompt`) and `lib/judge.js` (the gate-and-score taste judge that
picks which three of the ten candidates actually ship). Write 20 real texts
through it before you show anyone. If a line sounds like therapy, change the
prompt, not the page.

## Do not add yet

Accounts, a feed, a chatbot, analytics that store pastes.
Save cards are generated in the browser. Nothing is kept.

## Outside tester build

All beta builds enable free sequential access to all five drafts and all image/video exports. Production also enables public card links and text-free usage counts. The current writing engine is `shock-direct-v7`, which removes manually selected context while retaining the shock-comedy direction.

Each live draft has optional impact/share/flags/note feedback sent by `POST /api/feedback`. The endpoint verifies a seven-day signed provenance token, waits for a successful Supabase events insert, and uses a stable per-browser/request/draft UUID so retries cannot create duplicate rows. It stores `event = shock_feedback` in the existing events table without a schema migration. A failed save stays visibly unconfirmed. No automatic feedback or assumed owner ratings. Preview card-link copying is hidden because recipients may lack preview access; production links use almostsent.app. Image and video sharing remain available. See `docs/tester-build.md`.
