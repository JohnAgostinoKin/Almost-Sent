const { verifyCard, appOrigin, escapeHTML:e } = require('../lib/room/share');
module.exports = function(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Referrer-Policy','no-referrer');
  const token = req.query?.token;
  const card = verifyCard(token);
  if (!card) return res.status(404).send('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Card expired · Almost Sent</title><body style="background:#111;color:#fff;font:18px system-ui;padding:48px"><h1>This draft has disappeared.</h1><p>The link expired or is invalid.</p><a style="color:#ff705e" href="/">See what they almost sent</a></body></html>');
  const url = `${appOrigin()}/c/${token}`, og = `${appOrigin()}/api/og?token=${encodeURIComponent(token)}`;
  res.setHeader('Content-Type','text/html; charset=utf-8');
  return res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Almost Sent · the draft that stayed a draft</title><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta property="og:title" content="almost sent."><meta property="og:description" content="${e(card.draft)}"><meta property="og:image" content="${e(og)}"><meta property="og:url" content="${e(url)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${e(og)}"><link rel="stylesheet" href="/assets/app.css"></head><body class="shared-page"><header class="site-header"><a class="wordmark" href="/">almost sent<span>.</span><span class="brand-age">18+</span></a><span class="small-label">a fictional deleted draft</span></header><main class="shared-main"><p class="eyebrow">${e(card.lane)}</p><article class="shared-card"><p class="card-label">THE TEXT THEY SENT</p><p class="sent-bubble">${e(card.sent)}</p><p class="card-label unsent-label">THE DRAFT THEY DELETED</p><p class="draft-bubble">${e(card.draft)}</p><span class="deleted-note">deleted, for good reason</span></article><a class="primary link-button" href="/">Type what they sent</a><p class="footnote">Fictional people. Spectacularly bad judgment.</p></main></body></html>`);
};
