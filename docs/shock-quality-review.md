# First owner shock-quality review

December 18, 2026. Baseline `shock-direct-v4`, writer `google/gemini-3.8-flash`, source commit `d178328acdaa5cc7a1bb63a2fbcaf88c4a90954e`. Exact browser export retained unchanged in `bake/owner-feedback/shock-2026-12-18-01.json`; original requests/responses in `bake/archive/shock-2026-12-18-01.json`. Case IDs, input texts, and first results were checked against the baseline before saving. No ratings were filled in or altered.

## Results

- 25 first-attempt requests returned five candidates each. Only the first reveal was rated.
- 24 complete ratings and one flags-only response (text-03).
- 2/24 marked shareable (8.3%); 22/24 marked not shareable.
- Impact: Nothing 1, Mild 7, Nasty 7, WTF 7, Jaw-drop 2. Mean 2.08/4.
- Both Jaw-drop results were marked shareable: text-07 and text-23. No other result was marked shareable.
- The ride-seeker draft in text-03 was flagged Wrong speaker without an impact/share rating. Keep it unscored. Literally it still asks for a ride, so this is owner-reported role confusion, not a proven reversal; neither dismiss the flag nor claim the validator caught it.

## Direct edits and interpretation

The owner shortened text-01 to “i’d rather fuck a cactus.” and text-07 to “you gave me chlamydia.” The latter was already a 4/4, share-yes result. Both edits remove a tail after the revealing detail. Text-09 was flagged confusing: its lights-off premise undermines its appearance claim, and its last insult was unnecessary. Text-25 should not repeat the sent-text setup. Text-02’s suggested change replaces generic self-pity with a concrete betrayal. These observations support a focused editing revision, not a model-quality conclusion.

The old code privileged profanity: it could demote a writer-ranked first choice without a swear, and rejected rounds with no swear. That conflicts with the owner-approved short text-07 edit. Strong vulgarity stays in the voice; a compulsory word must not add a weaker ending.

## Revision v5

Same model, five lanes, sender verifier, bounded role repair, safety boundaries and reveal/share flow. Prompt targets 3–9 words, with a 14-word validation ceiling (the other owner-approved reveal is 13 words). Explicitly stop at the payoff, avoid echoing the sent text, preserve literal logic and original action ownership, and prefer concrete disclosures over generic abuse. Code preserves writer ranking without a profanity quota. No automatic trimming, taste judge, or invented owner score.

The next batch reuses the same 25 inputs once each, retaining failures and all outputs. This tests the combined revision; it cannot isolate the effect of each editing instruction and is not blind. Two inputs now appear as feedback examples, so distinguish those calibration cases from the other 23 when evaluating improvement. Automated tests verify contracts, not shock quality. New results require new owner ratings before claiming an improvement.

## Reproducing the capture

`python scripts/capture-review.py --url "$REVIEW_PREVIEW_URL" --engine shock-direct-v5 --commit COMMIT_SHA --batch-id NEW_BATCH_ID --output bake/NEW_BATCH.json`

Use the authenticated preview URL only in the invocation; no access token is saved in the report. The script checks the live engine before starting, paces one request per 10.5 seconds, checkpoints every attempt, strips generated share links, and refuses an existing output path. A completed batch is promoted to the current review file only after all 25 attempts are accounted for. Do not silently rerun failures. Match COMMIT_SHA to the deployment before capturing.

## Round 2 observed results — not an established quality improvement

All 25 first attempts returned five drafts from `shock-direct-v5` at commit `61d58e06fad0e5913f188a2ae41632343b15333d`, using the same `google/gemini-3.8-flash` model. One candidate received the existing bounded perspective repair. All 125 returned drafts fit the 14-word ceiling and carry the sender-check contract. This does not independently establish semantic accuracy.

| Observation | Round 1 | Round 2 |
| --- | ---: | ---: |
| Successful requests | 25/25 | 25/25 |
| Mean first-reveal length | 11.60 words | 7.88 words |
| Maximum first-reveal length | 14 words | 12 words |
| First reveals containing an uncensored swear* | 25/25 | 1/25 |
| All candidates containing an uncensored swear* | 44/125 | 14/125 |
| First reveals labeled Shock | 8/25 | 25/25 |
| Owner marked shareable | 2/24 scored | Not rated |

*Counted with the same word-family regex formerly used by the engine, not a comprehensive semantic vulgarity rating.

Shortening worked mechanically. Profanity fell sharply, which conflicts with the owner's continuing vulgarity requirement. Every lead being Shock also raises a possible category-order bias; it does not prove those leads are the best available candidates. Do not call this a creative success or silently reroll the weak results. Round 2 remains an explicit preview experiment. The original 24 ratings and the flags-only case remain accessible through the round selector and are not copied into Round 2. Production is unchanged.

Validation: 32 automated tests passed; preview and production-mode builds passed, and production-mode output excluded review assets. After replacing the current batch, the six review tests and preview build were rerun. Human ratings are still required to measure Round 2 shareability.

## v6: short and vulgar, with explicit reveal ordering

The owner explicitly requested: “Keep them short, but bring back the profanity, grossness, vullgarity, etc”. The v6 brief restores strong profanity naturally inside at least three of five drafts and stronger gross/raunchy lane definitions. The 3–9-word target, hard 14-word maximum, original-sender contract and stop-at-payoff rule remain. A stronger nonprofane reveal is not automatically demoted.

The v5 observation of 25/25 Shock leads motivated separating writing order from reveal order. The writer receives shuffled lane order, produces all five, and supplies an explicit complete ranking. Code validates a strict five-lane permutation before role checks, then orders the verified/repaired candidates with that ranking. A chosen lead cannot bypass sender repair. There is no new model, taste judge or generation retry. A ranking does not prove quality; live output and owner ratings must assess it.

### v6 first-attempt live verification

Source commit `10438a0c5d46ecd9fc6d6fa8a4d60627f594e734`, unchanged writer `google/gemini-3.8-flash`. Round 3 used the same 25 inputs once each: 24 successes and 1 provider failure, retained without retry (text-15, `provider_unavailable`). All 120 returned drafts satisfied the 14-word ceiling, five-lane contract and strict explicit reveal permutation, and carry the sender verification marker. These are structural checks, not proof that every semantic judgment is correct.

- Mean first reveal: 8.67 words; maximum first reveal: 13; maximum across all drafts: 14.
- Profanity by the same word-family regex: 10/24 first reveals, compared with 1/25 in v5. Across all candidates: 34/120, compared with 14/125 in v5. The regex misses some crude bodily vocabulary and is not a taste score.
- Lead categories: 8 shock, 10 raunchy, 5 gross, 1 roast. No hardcoded category rotation or profanity-based promotion was used.
- 2/24 successful rounds met the prompt's at-least-three-profane-drafts target. This confirms the direction shifted, not universal adherence.
- 9 candidates received the existing bounded sender repair; no generation or quality retries were added.

The batch now has shorter, more vulgar output and several leading categories. Shareability and jaw-drop quality still need owner ratings. Original feedback and both prior rounds are retained. The review defaults to Round 3; Round 1 and Round 2 remain selectable with separate saved ratings. Production is unchanged.

Validation: 35 automated tests passed, including strict ranking rejection, a raunchy winner independent of draft array order, and sender repair of a chosen lead. The review tests, preview build, production-mode build exclusion and diff check were rerun for the completed data and three-round review page.
