const { generate, validateRequest, VERSION } = require('../lib/room/engine');
const { signCard, appOrigin } = require('../lib/room/share');
const { signFeedback } = require('../lib/room/feedback');
const { createLimiter } = require('../lib/rateLimit');
const { RoomError } = require('../lib/room/provider');
const limited = createLimiter({ windowMs:60000, max:8 });
const MESSAGES = {
  invalid_input: 'Paste a text between 1 and 300 characters.', invalid_options: 'Choose one of the listed contexts.',
  not_configured: 'The writing room is not connected yet. You can explore an example below.',
  pipeline_timeout: 'That one took too long. Try again, or give us a shorter text.',
  not_enough_drafts: 'Not enough drafts made the cut. Try again with a little more context.',
  perspective_mismatch: 'That round lost track of who sent the text. Please try again.',
  invalid_perspective_response: 'We couldn’t verify who wrote those drafts. Please try again.',
  invalid_reveal_order: 'The writers lost the reveal order. Please try again.',
  provider_credits: 'The writing room is temporarily unavailable. Try again later.'
};
function readBody(body) {
  if (typeof body === 'string') { if (Buffer.byteLength(body)>4096) throw new RoomError('invalid_input',400); try { return JSON.parse(body); } catch { throw new RoomError('invalid_input',400); } }
  return body;
}
function createHandler(run = generate) {
  return async function handler(req,res) {
    res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
    if (req.method==='GET' && req.query?.ping==='1') return res.status(200).json({ok:true,engine:VERSION});
    if (req.method!=='POST') { res.setHeader('Allow','POST'); return res.status(405).json({error:'POST only'}); }
    if (req.headers.origin) {
      try { if (new URL(req.headers.origin).host !== req.headers.host) return res.status(403).json({error:'Use Almost Sent to generate a draft.'}); }
      catch { return res.status(403).json({error:'Invalid origin'}); }
    }
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    if (limited(ip)) { res.setHeader('Retry-After','60'); return res.status(429).json({status:'error',error:'Give the writers a minute. Please try again shortly.'}); }
    try {
      const input = validateRequest(readBody(req.body));
      const result = await run(input);
      if (result.status==='success') {
        for (const [index,draft] of result.results.entries()) {
          const token = signCard({sent:input.text,draft:draft.unsent_text,lane:draft.lane_display});
          draft.share_url = token ? `${appOrigin()}/c/${token}` : null;
          draft.feedback_token = signFeedback({...result,input_text:input.text},draft,index+1);
        }
        result.share_card_url = result.results[0]?.share_url || null;
      }
      console.log(JSON.stringify({event:'room_generation',status:result.status,latency_ms:result.latency_ms,timings_ms:result.timings_ms,model_calls:result.model_calls}));
      return res.status(200).json(result);
    } catch (err) {
      const code = err instanceof RoomError ? err.code : 'provider_unavailable';
      const metrics=err instanceof RoomError?{stage:err.stage,latency_ms:err.latency_ms,timings_ms:err.timings_ms,finish_reason:err.finish_reason}:{};
      console.warn(JSON.stringify({event:'room_error',code,...metrics}));
      return res.status(err instanceof RoomError ? err.status : 503).json({status:'error',code,...metrics,error:MESSAGES[code] || 'The writing room lost its train of thought. Please try again.'});
    }
  };
}
module.exports = createHandler();
module.exports.createHandler = createHandler;
