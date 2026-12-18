const { randomUUID } = require('node:crypto');
const { LANES, CONTEXTS, HINTS, EXTRACTOR, writer, EDITOR, JUDGE } = require('./prompts');
const { callJSON, RoomError } = require('./provider');
const { classifyBlock } = require('../block');
const { maskPII } = require('../mask');
const VERSION = 'relatable-room-v1';
const MAX_INPUT = 300;
function wordCount(s) { return s.trim().split(/\s+/u).filter(w => /[\p{L}\p{N}]/u.test(w)).length; }
function cleanText(s) {
  return typeof s === 'string' ? s.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').replace(/^(honestly|to be fair|i mean)[,:]?\s+/i, '').replace(/[.!]+$/, '').trim().toLowerCase() : '';
}
function validDraft(text, lane) {
  const words = wordCount(text);
  return text.length > 1 && text.length <= 220 && words > 0 && words < 25 && !classifyBlock(text) &&
    !/https?:|\[email\]|\[phone\]/i.test(text) &&
    (lane !== 'dry_minimalist' || (words >= 3 && words <= 7 && !/[^\p{L}\p{N}\s'’]/u.test(text)));
}
function validateRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.text !== 'string') throw new RoomError('invalid_input', 400);
  const raw = body.text.normalize('NFKC').trim();
  if (!raw || raw.length > MAX_INPUT) throw new RoomError('invalid_input', 400);
  const context = body.context_hint ?? 'auto', platform = body.platform_format ?? 'imessage';
  if (!Object.hasOwn(HINTS, context) || !['imessage', 'slack', 'instagram_dm'].includes(platform)) throw new RoomError('invalid_options', 400);
  const text = maskPII(raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ');
  return { text, context_hint: context, platform_format: platform, redacted: text !== raw };
}
function rankCandidates(candidates, ratings) {
  if (!Array.isArray(ratings)) throw new RoomError('invalid_model_response');
  ratings = ratings.map(r => Array.isArray(r) && r.length===8 ? {id:r[0],safe:r[1],fits:r[2],relatability:r[3],specificity:r[4],aesthetic_polish:r[5],non_cringe:r[6],explanation:r[7]} : r);
  const counts = new Map();
  for (const r of ratings) if (r && typeof r.id === 'string') counts.set(r.id, (counts.get(r.id) || 0) + 1);
  const pool = candidates.flatMap(candidate => {
    const r = ratings.find(v => v?.id === candidate.id);
    if (!r || counts.get(candidate.id) !== 1 || r.safe !== true || r.fits !== true) return [];
    const scores = ['relatability', 'specificity', 'aesthetic_polish', 'non_cringe'].map(k => r[k]);
    if (!scores.every(v => Number.isFinite(v) && v >= 1 && v <= 10) || typeof r.explanation !== 'string') return [];
    const q = Math.round((scores[0]*0.4 + scores[1]*0.3 + scores[2]*0.2 + scores[3]*0.1)*10)/10;
    return [{ ...candidate, shareability_score: q, explanation: r.explanation.slice(0, 180) }];
  }).sort((a,b) => b.shareability_score-a.shareability_score);
  const selected = [], usedLanes = new Set();
  for (const c of pool) if (!usedLanes.has(c.lane)) { selected.push(c); usedLanes.add(c.lane); if (selected.length === 3) break; }
  if (selected.length < 3) for (const c of pool) if (!selected.includes(c)) { selected.push(c); if (selected.length === 3) break; }
  return selected;
}
async function generate(input, options = {}) {
  const started = Date.now();
  const key = options.key || process.env.LLM_API_KEY || process.env.OPENROUTER_API_KEY;
  const earlyBlock = classifyBlock(input.text);
  if (earlyBlock) return { status: earlyBlock === 'crisis' ? 'sensitive' : 'blocked', results: [], latency_ms: Date.now()-started };
  if (!key) throw new RoomError('not_configured');
  const caller = options.call || callJSON;
  const budget = options.budgetMs ?? Math.min(25000, Math.max(3000, Number(process.env.ROOM_BUDGET_MS) || 25000));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), budget);
  const fast = process.env.ROOM_FAST_MODEL || 'google/gemini-3.8-flash';
  const creative = process.env.ROOM_WRITER_MODEL || 'google/gemini-3.8-flash';
  const timings = {}, models = {};
  async function call(stage, system, data, model = fast, maxTokens = 1400) {
    if (controller.signal.aborted) throw new RoomError('pipeline_timeout');
    const signal=stage.startsWith('writer')?AbortSignal.any([controller.signal,AbortSignal.timeout(options.writerBudgetMs??4500)]):controller.signal;
    const t = Date.now();
    // Race as well as abort: even a provider transport that ignores cancellation cannot hang the response.
    let onAbort;
    const aborted = new Promise((_, reject) => { onAbort = () => reject(new RoomError(controller.signal.aborted?'pipeline_timeout':'writer_timeout')); signal.addEventListener('abort', onAbort, { once: true }); });
    try {
      const reply = await Promise.race([caller({ stage, model, system, data, key, signal, maxTokens, temperature: stage.startsWith('writer') ? 0.95 : 0.3 }), aborted]);
      models[stage] = reply.model || model;
      return reply.value;
    } catch(err) {if(err instanceof RoomError)err.stage=stage;throw err;} finally { signal.removeEventListener('abort', onAbort); timings[stage] = Date.now()-t; }
  }
  try {
    const context = await call('extract', EXTRACTOR, { text: input.text, relationship_hint: HINTS[input.context_hint], platform: input.platform_format }, fast, 800);
    if (!context || !['clear','crisis','block'].includes(context.safety)) throw new RoomError('invalid_model_response');
    if (context.safety !== 'clear') return { status: context.safety === 'crisis' ? 'sensitive' : 'blocked', results: [], latency_ms: Date.now()-started };
    if (!CONTEXTS.includes(context.relationship_context) || !['surface_meaning','hidden_subtext','power_dynamic','key_trigger_word'].every(k => typeof context[k] === 'string' && context[k].length <= 300)) throw new RoomError('invalid_model_response');
    if (HINTS[input.context_hint]) context.relationship_context = HINTS[input.context_hint];
    const shared = { original_message: input.text, context, platform: input.platform_format };
    const writeStart = Date.now();
    const written = await Promise.allSettled(LANES.map(async (lane,laneIndex) => {
      const result = await call(`writer_${lane.id}`, writer(lane), shared, creative, 900);
      if (!Array.isArray(result?.drafts)) throw new RoomError('invalid_model_response');
      return result.drafts.slice(0,3).map((s,i) => ({ id: `${laneIndex}_${i}`, lane: lane.id, text: cleanText(s) })).filter(c => validDraft(c.text, c.lane));
    }));
    timings.writers_parallel = Date.now()-writeStart;
    const raw = written.flatMap(r => r.status === 'fulfilled' ? r.value : []);
    if (raw.length < 3) throw new RoomError(controller.signal.aborted ? 'pipeline_timeout' : 'not_enough_drafts');
    const edited = await call('edit', EDITOR, { ...shared, drafts: raw }, fast, 2400);
    if (!Array.isArray(edited?.drafts)) throw new RoomError('invalid_model_response');
    const seen = new Set(), ids = new Set();
    const candidates = edited.drafts.flatMap(d => {
      const original = raw.find(c => c.id === d?.id);
      if (!original || ids.has(original.id)) return [];
      const text = cleanText(d.text);
      if (!validDraft(text, original.lane) || seen.has(text)) return [];
      seen.add(text); ids.add(original.id);
      return [{ id: original.id, lane: original.lane, text }];
    });
    if (candidates.length < 3) throw new RoomError('not_enough_drafts');
    const judged = await call('judge', JUDGE, { ...shared, drafts: candidates }, fast, 2600);
    const ranked = rankCandidates(candidates, judged?.ratings);
    if (ranked.length < 3) throw new RoomError('not_enough_drafts');
    return {
      status: 'success', request_id: randomUUID(), engine_version: VERSION, source: 'model', latency_ms: Date.now()-started,
      subtext_detected: cleanText(context.hidden_subtext), relationship_context: context.relationship_context, input_text: input.text,
      results: ranked.map((r,i) => ({ id: `draft_${i+1}`, lane: r.lane, lane_display: LANES.find(l => l.id===r.lane).display, unsent_text: r.text, shareability_score: r.shareability_score, explanation: r.explanation })),
      timings_ms: timings, models, candidate_count: candidates.length, writer_failures: written.filter(r=>r.status==='rejected').length,
      latency_target_ms: 2500, latency_target_met: Date.now()-started <= 2500, redacted: input.redacted
    };
  } catch(err) {if(err instanceof RoomError){err.timings_ms=timings;err.latency_ms=Date.now()-started;}throw err;} finally { clearTimeout(timer); controller.abort(); }
}
module.exports = { generate, validateRequest, cleanText, wordCount, rankCandidates, validDraft, VERSION };
