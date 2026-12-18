# Public beta

The owner authorized public launch on December 18, 2026. The public destination is https://almostsent.app, with www.almostsent.app also attached to the production project. Main is the release branch. Use a production rebuild so server configuration and generated share-card origins are correct; do not promote a protected preview artifact directly.

`lib/release.js` keeps `BETA=true` in every environment. All five reveals and all image/video/card-link exports are free. Production alone sets `PUBLIC_BETA=true`, enabling public card links and the usage-count client. Optional signed feedback remains enabled. No purchases, subscriptions, token charges or account requirement. `/review` and its archived datasets/layout fixture are excluded from production.

The current engine is `shock-direct-v7`, with the same five short adult-comedy lanes and original-sender verification. The sent text supplies context; there is no relationship selector. The public beta uses the phone-first layout, 18+ acknowledgment, privacy and House rules pages. Original contest terms remain preserved; beta feedback is not a contest entry.

## Measuring traction

The existing Supabase events table receives a separate, strictly validated set of beta events. No schema change is required. A random browser-tab session ID is stored in sessionStorage. These counts do not contain pasted/generated text, URLs, referrers or contacts. A browser's Global Privacy Control disables the automatic usage-count client. Optional feedback has separate explicit disclosure and includes the rated text and draft.

- `beta_visit`: app or shared-card page visit. Distinct device_id values are tab sessions, not verified people or durable unique visitors.
- `beta_round`: success, error, blocked or timeout. Cached resubmissions do not count as new rounds.
- `beta_reveal`: a new live reveal at positions 2–5. Revisiting an already revealed draft does not count.
- `beta_export`: download_started, share_completed or link_copy, with format and example/live status. A completed native share callback is not proof of a social post, recipient or view. Downloads and copied links are separate from shares.
- `shock_feedback`: voluntarily submitted ratings; share intent is not an observed share.

The client sends counts without blocking the interface. The endpoint validates literal fields only, requires same origin, limits body size and request rate, awaits storage, and uses event UUIDs with duplicate-ignore inserts. Counts may be missing due to privacy settings, network failure or blocking and may be spoofed; they are directional product signals, not billing or fraud-proof analytics.

Use `?qa=1` for release checks; it marks that tab session's usage records. Exclude `meta.qa=true` and feedback notes beginning `QA verification` from audience results. Preview events are always marked QA by the server. Do not invent ratings or count developer checks as traction.

```sql
select event, meta->>'surface' as surface, meta->>'outcome' as outcome,
       meta->>'format' as format, meta->>'action' as action,
       count(*) as events, count(distinct device_id) as tab_sessions
from public.events
where event in ('beta_visit','beta_round','beta_reveal','beta_export')
  and coalesce((meta->>'qa')::boolean,false)=false
  and created_at >= '2026-12-18T00:00:00Z'
group by 1,2,3,4,5 order by 1,2,3,4,5;
```

## Release checks

Run tests and both build modes. Production must remain free, enable public sharing, exclude `/review`, and point signed card links at almostsent.app. Verify the public domain without a preview-access link: generation, all five reveals, public card page and OpenGraph image, optional feedback storage, QA usage counts, 18+ and legal-page links. Physical-device keyboard, native share sheet and video support remain real-device checks.
