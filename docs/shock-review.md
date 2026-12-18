# Shock-direction preview review

Engine: `shock-direct-v2`. Tested code: `6cb467093798b15821bd227348b2bbbc24b52e5d`. December 18, 2026.

## What changed

The earlier seven-call relatable pipeline is replaced by one generation call. No separate comedy judge, editor, subtext extractor, score or explanation. Three owner-written examples set the tone. Structural checks and existing content boundaries remain. The interface, sharing tools and exports are retained.

## Measured results

- 12 automated checks, build and whitespace checks pass.
- Both five-scenario live batches returned three valid drafts per request, with one model call each.
- Final batch: median generation 2.865s; range 2.295–3.460s. Median HTTP round trip from the test environment: 5.477s. Two of five pipeline responses met 2.5s.
- Previous multi-stage engine median: 10.629s. These small development samples are not an SLA or a controlled humor preference study.
- Browser verified updated adult notice, live generation, three cards and absence of score/explanation UI.
- No owner quality ratings have been assigned to these new outputs.

## Editorial limits

The new outputs are cruder and the pipeline is faster. Some still miss the creative contract: “i stared at the banner until my screen timed out” remains mild observation, while other lines use stock insults. Removing the judge does not establish consistently screenshot-worthy comedy. Every first attempt is preserved in `bake/shock-direct-results.json`; none is labeled owner-approved.

The creative target stays fixed in [product-direction.md](product-direction.md). Future calibration needs the actual text and draft alongside human reaction and share/no-share feedback.

## Final first-attempt outputs

### just circling back on this

Generation: 2.295s · 1 model call

- **Shock:** answer me or i'm shitting in the communal microwave
- **Roast:** did you get hit by a bus or are you just illiterate
- **Raunchy:** i'm masturbating until you reply to this email

### we’re not judging, we’re just concerned

Generation: 2.391s · 1 model call

- **Shock:** we took bets on which gutter you die in
- **Roast:** the entire family group chat exists just to laugh at you
- **Gross:** you smell like cold hot dog water and bad choices

### sorry, just saw this

Generation: 2.917s · 1 model call

- **Shock:** i saw it immediately i just hated the sight of your name
- **Gross:** sorry i had food poisoning diarrhea all over my thighs
- **Roast:** i stared at the banner until my screen timed out

### let’s definitely catch up soon

Generation: 2.865s · 1 model call

- **Shock:** i told everyone you died so don't embarrass me
- **Gross:** only if i can shit with your bathroom door open
- **Roast:** i'd rather gargle warm battery acid than hear about your podcast

### no worries at all

Generation: 3.460s · 1 model call

- **Roast:** worrying about you would require thinking about you
- **Shock:** no worries i already stole four hundred bucks from your coat
- **Raunchy:** i can't worry while i still taste your brother

Production is unchanged. Payments remain deferred.
