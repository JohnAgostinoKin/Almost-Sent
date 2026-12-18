const {createHmac,timingSafeEqual,createHash}=require('node:crypto');
const {maskPII}=require('../mask');
const FLAGS=['too_tame','too_long','wrong_speaker','does_not_fit','extra_ending'];
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function secret(){return process.env.SHARE_SIGNING_SECRET||process.env.LLM_API_KEY||process.env.OPENROUTER_API_KEY;}
function signature(data,key){return createHmac('sha256',key).update(`almostsent-feedback-v1:${data}`).digest('base64url');}
function signFeedback(payload,draft,position,key=secret(),now=Date.now()){
  if(!key)return null;
  const record={v:1,request_id:payload.request_id,draft_id:draft.id,sent:maskPII(payload.input_text),draft:draft.unsent_text,lane:draft.lane,position,engine:payload.engine_version,model:payload.models?.generate||'unknown',exp:Math.floor(now/1000)+7*86400};
  const data=Buffer.from(JSON.stringify(record)).toString('base64url');
  return `${data}.${signature(data,key)}`;
}
function verifyFeedback(token,key=secret(),now=Date.now()){
  if(!key||typeof token!=='string'||token.length>3000)return null;
  const [data,sig,...extra]=token.split('.');
  if(extra.length||!data||!/^\w[\w-]*$/.test(data)||!sig||!/^[\w-]{43}$/.test(sig))return null;
  const expected=Buffer.from(signature(data,key)),given=Buffer.from(sig);
  if(expected.length!==given.length||!timingSafeEqual(expected,given))return null;
  try{
    const p=JSON.parse(Buffer.from(data,'base64url').toString('utf8'));
    if(p.v!==1||!UUID.test(p.request_id)||!Number.isFinite(p.exp)||p.exp*1000<=now||!Number.isInteger(p.position)||p.position<1||p.position>5)return null;
    if(!['draft_id','sent','draft','lane','engine','model'].every(k=>typeof p[k]==='string')||p.sent.length>300||p.draft.length>220)return null;
    return p;
  }catch{return null;}
}
function feedbackRow(body,verify=verifyFeedback){
  if(!body||typeof body!=='object'||Array.isArray(body)||!UUID.test(body.device_id)||!Number.isInteger(body.impact)||body.impact<0||body.impact>4||!['yes','no','unsure'].includes(body.share))return null;
  if(!Array.isArray(body.flags)||body.flags.length>FLAGS.length||body.flags.some(x=>!FLAGS.includes(x))||typeof body.notes!=='string'||body.notes.length>400)return null;
  const record=verify(body.token);if(!record)return null;
  // Stable ID makes retries safe after an interrupted response, without a migration.
  const hex=createHash('sha256').update(`feedback-v1:${body.device_id.toLowerCase()}:${record.request_id}:${record.draft_id}`).digest('hex');
  const id=`${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20,32)}`;
  const {exp,v,...source}=record;
  return {id,device_id:body.device_id.toLowerCase(),event:'shock_feedback',meta:{schema_version:1,...source,impact:body.impact,share:body.share,flags:[...new Set(body.flags)],notes:maskPII(body.notes.trim())}};
}
async function saveFeedback(row,{fetchImpl=fetch,url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY}={}){
  if(!url||!key)throw new Error('feedback_not_configured');
  const response=await fetchImpl(`${url.replace(/\/+$/,'')}/rest/v1/events?on_conflict=id`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(row),signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw new Error('feedback_storage_failed');
}
module.exports={signFeedback,verifyFeedback,feedbackRow,saveFeedback};
