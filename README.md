# almost sent.

## Current rebuild (December 2026)

The app generates five short, outrageous fictional discarded drafts through one generation call plus a sender-perspective check, showing the strongest profane result first. One more reveal is free; the remaining three use demo tokens. Shock, roast, gross, deranged and raunchy comedy are the fixed creative direction. There is no comedy judge or tone editor. All five drafts must pass the original-sender check; failed roles get one targeted repair and recheck before any reveal. Story images, browser video export and signed share cards remain. See the [creative contract](docs/product-direction.md).

Start here: [rebuild architecture, configuration and limitations](docs/rebuild.md).

```bash
npm ci
npm test
npm run build
npm run dev
```

Set `LLM_API_KEY` in the server environment for live generation. Without it, only explicitly labeled examples are available. There is no silent mock fallback. The default model is `google/gemini-3.8-flash`; `ROOM_WRITER_MODEL` can override it. `npm run dev` reads process environment variables; load a local environment file explicitly with `node --env-file=.env scripts/dev.js` if needed.

The sub-2.5-second target must be verified against actual provider timings. A clearly labeled demo-token flow is available for review; real purchases and secure paid entitlements are not connected. This development branch does not update production.

---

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
