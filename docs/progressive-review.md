# Progressive reveal preview review

December 18, 2026. Code commit: `f87d06d7eef2beeda4bd95447149d612efbd6407`.

- 17 automated tests pass. Build and diff checks pass.
- Live five-input batch: 5/5 successful, each with five unique categories, one model call, and a profane lead. Median generation 2,489 ms; range 2,136–9,246 ms. Three of five met the 2.5-second target. Full first-attempt results are in `bake/progressive-live-results.json`.
- Chrome preview review confirmed: one initial result, second reveal free, third reveal debits one demo token, canceling the dialog debits nothing, first card is free, second distinct card costs one demo token. All five category names are present; the hero/card use “they”; the phone is upright; the restraint CTA is gone.
- Live browser generation displayed one profane, punctuated lead and four remaining categories in 2.6 seconds. No claims of guaranteed shock or audience approval.
- Earlier in this change, a strict three-of-five profanity quota rejected a complete round in the browser. The final code instead selects the highest-ranked profane candidate as the lead and retains all categories. This avoids throwing away the round for an unmet quota while retaining the prompt's stronger profanity guidance.
- This turn verified desktop Chrome. Native mobile sharing and real-device MP4 are not newly verified. Existing video timing/codec tests pass.
- Token UX is explicitly a demo. The owner is evaluating freemium daily limits, packs and subscriptions. No real payment product, price, account identity, durable credit ledger or secure paywall was activated. The production site is unchanged.
