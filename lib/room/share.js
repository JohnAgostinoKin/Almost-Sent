const { createHmac, timingSafeEqual } = require('node:crypto');
const { maskPII } = require('../mask');
const THEMES = ['imessage_dark','imessage_light','slack','terminal'];
function secret() { return process.env.SHARE_SIGNING_SECRET || process.env.LLM_API_KEY || process.env.OPENROUTER_API_KEY; }
function signature(data, key) { return createHmac('sha256', key).update(`almostsent-share-v1:${data}`).digest('base64url'); }
function signCard(card, key = secret(), now = Date.now()) {
  if (!key) return null;
  const payload = { v:1, sent:maskPII(card.sent).slice(0,300), draft:maskPII(card.draft).slice(0,220), lane:String(card.lane || 'Almost sent').slice(0,40), theme:THEMES.includes(card.theme) ? card.theme : 'imessage_dark', exp:Math.floor(now/1000)+7*86400 };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${signature(data,key)}`;
}
function verifyCard(token, key = secret(), now = Date.now()) {
  if (!key || typeof token !== 'string' || token.length > 2400) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !/^[\w-]+$/.test(parts[0]) || !/^[\w-]{43}$/.test(parts[1])) return null;
  const expected = Buffer.from(signature(parts[0],key)), given = Buffer.from(parts[1]);
  if (expected.length !== given.length || !timingSafeEqual(expected,given)) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[0],'base64url').toString('utf8'));
    if (p.v !== 1 || !Number.isFinite(p.exp) || p.exp*1000 <= now || !['sent','draft','lane'].every(k=>typeof p[k]==='string') || p.sent.length>300 || p.draft.length>220 || !THEMES.includes(p.theme)) return null;
    return p;
  } catch { return null; }
}
function appOrigin() { return process.env.PUBLIC_APP_URL?.replace(/\/$/,'') || (process.env.VERCEL_ENV==='production' ? 'https://almostsent.app' : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'); }
function escapeHTML(text) { return String(text).replace(/[&<>"']/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
module.exports = { signCard, verifyCard, appOrigin, escapeHTML, THEMES };
