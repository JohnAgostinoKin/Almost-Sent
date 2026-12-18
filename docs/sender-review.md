# Original sender regression review

December 18, 2026. Final code commit `1d8193d31eed2229e7991dd8168e3f67b3a7bbcf`, engine `shock-direct-v4`.

The owner reported input “i think we need a break” producing second reveal “take a permanent one, you broke dick sociopath.” That line belongs to the recipient answering the breakup proposal. The original sender must remain the initiator in every candidate.

## Implemented

- Explicit original-sender/recipient/before-sent-message scene in every generation call; candidates are independent alternatives, never dialogue turns.
- A narrow speaker-continuity check across all five candidates before revealing or signing anything. It returns only verdicts, no comedy scores or explanations.
- One targeted rewrite and recheck for failed roles. Malformed, uncertain, timed-out or still-wrong checks fail the round. Valid candidates remain unchanged.
- Live browser rounds require the new sender contract for all free and token reveals.
- Normal calls: generation plus perspective check. Maximum four calls with repair, bounded by one default 20-second deadline. Generation is slower than the previous single-call version.

## Validation

25 tests pass, including the exact owner example, second-slot repair, malformed verdicts and repairs, repeated failure, uncertainty, shared timeout, API non-disclosure and browser refusal of old/unverified rounds. Build and diff checks pass.

The six initial live cases produced five successful rounds (25 drafts) and one `missing_profanity` error with no drafts. No speaker reversal was found when reading those 25 returned drafts against their role invariants. The error was the existing profanity contract on “i can't make it tonight,” not a role-check failure. Retain it in the results rather than treating it as a success.

The owner’s breakup case on the final prompt returned five same-sender drafts in 3.65 seconds of pipeline time (8.33 seconds HTTP round trip), using two calls and no repair. Chrome independently generated the exact same input, then clicked “One more · free”: both visible options remained the breakup initiator. A ride-request browser test also kept the requester as speaker through the second reveal. The full API samples are in `bake/sender-live-results.json`.

These are regression checks, not a guarantee of semantic accuracy or a claim that every line is funny. The verifier is a model and can still misclassify. No production promotion, payment activation or change to token prices occurred.
