# Historical relatable-pipeline review — December 18, 2026

Superseded by the owner’s shock-and-awe direction and `shock-direct-v2`. Retained as development evidence, not current output or performance.

The rebuild is on `codex/relatable-rebuild`, draft PR #4. Production has not changed. The new comedy direction follows the design brief: plausible discarded drafts, social tells and short admissions. These outputs are fictional.

## Validation

- `npm test`: 12 passing checks for pipeline concurrency, validation, safety, deadlines, provider output handling, share signing, API behavior, video timing and actual OG PNG generation.
- `npm run build` and `git diff --check` passed.
- Latest engine revision `471fda90768b271becce522cab4f7e9e65bc1faf`: 5/5 first attempts returned three drafts, one test per relationship context. Two rounds tolerated a timed-out writer.
- Pipeline median: 10.629 seconds; range 10.197–12.414 seconds. Median measured HTTP round trip from the test environment: 14.454 seconds. **None met the 2.5-second target.**
- Earlier iterations had one pipeline timeout and one invalid model response; those failures are retained in `bake/rebuild-live-results.json`. Token headroom and writer deadlines were adjusted before the final test.
- Browser checks: live generation, selection, copy link, signed share page, four card styles, deployed video bundle and mobile layout at 320/390-pixel iframe widths. This is layout verification, not a physical iOS/Android sharing test.
- Downloaded video inspected with ffprobe: 1080×1920, 96 VP9 frames, Opus audio, 4.02-second WebM. Frames at 1.6 and 3.7 seconds show the draft and final polite text respectively. MP4 is negotiated only when H.264 and AAC encoders are available; it was not available in this test browser.
- Deployed OpenGraph endpoint returned HTTP 200 with a real 1200×630 PNG.
- Changing the selected draft/style during export discards the stale video result.

## Latest first-attempt drafts

These are all three outputs for each test. No cherry-picking or owner quality ratings. Automated judge scores are editorial estimates, not viral predictions.

### just circling back on this

Context: `{row["context_hint"]}` · pipeline {row["latency_ms"]/1000:.2f}s

- **Corporate subtext:** thanks for making me be the annoying person who follows up
- **The realist:** giving you until noon before i start adding bosses to cc
- **Deadpan:** stop making me ask

### we’re not judging, we’re just concerned

Context: `{row["context_hint"]}` · pipeline {row["latency_ms"]/1000:.2f}s

- **The realist:** we already discussed you at dinner and the consensus is bad
- **Overthinker:** we muted the tv so everyone could listen to me send this
- **Deadpan:** we already talked without you

### sorry, just saw this

Context: `{row["context_hint"]}` · pipeline {row["latency_ms"]/1000:.2f}s

- **The realist:** saw it immediately and spent the afternoon deciding if i liked you enough to type
- **Deadpan:** i watched it pop up
- **Corporate subtext:** i looked at the banner four hours ago and waited until i got bored

### let’s definitely catch up soon

Context: `{row["context_hint"]}` · pipeline {row["latency_ms"]/1000:.2f}s

- **Corporate subtext:** see you at mutual friends weddings until we die
- **Overthinker:** see you when one of us feels guilty enough to reply to an instagram story
- **The realist:** see you at trader joe’s in two years

### no worries at all

Context: `{row["context_hint"]}` · pipeline {row["latency_ms"]/1000:.2f}s

- **Overthinker:** typed an exclamation mark then deleted it so you know i noticed
- **Corporate subtext:** some worries actually but we don't know each other well enough for that
- **Deadpan:** holding this against you quietly

## Release limits

Speed is the main unmet requirement. The four serial stages still add up to roughly ten seconds with this provider/model; parallel writers alone do not deliver a 2.5-second pipeline. Model score is not evidence of audience response. Owner taste calibration and actual mobile sharing still need review.

Payments and daily paid entitlements remain deferred. The per-instance minute guard is not a global spending cap. Preview protection prevents external social crawlers from fetching share cards; the public production host is needed to test real iMessage/social unfurls.

See [rebuild architecture](rebuild.md) for configuration and deployment notes.
