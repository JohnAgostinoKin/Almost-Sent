const {randomUUID}=require('node:crypto');
const {LANES,HINTS,GENERATOR}=require('./prompts');
const {callJSON,RoomError}=require('./provider');
const {classifyBlock}=require('../block');
const {maskPII}=require('../mask');
const VERSION='shock-direct-v3';
const MAX_INPUT=300;
function wordCount(text){return text.trim().split(/\s+/u).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;}
function cleanText(text){return typeof text==='string'?text.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().toLowerCase():'';}
function hasProfanity(text){return /\b(?:fuck\w*|motherfuck\w*|shit\w*|bullshit|asshole\w*|bitch\w*|cock\w*|dick\w*|cunt\w*|pussy|whore\w*)\b/i.test(text);}
function validDraft(text){return text.length>1&&text.length<=180&&wordCount(text)>0&&wordCount(text)<=18&&!classifyBlock(text)&&! /https?:|\[email\]|\[phone\]/i.test(text)&&maskPII(text)===text;}
function validateRequest(body){
  if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.text!=='string')throw new RoomError('invalid_input',400);
  const raw=body.text.normalize('NFKC').trim();
  if(!raw||raw.length>MAX_INPUT)throw new RoomError('invalid_input',400);
  const context=body.context_hint??'auto',platform=body.platform_format??'imessage';
  if(!Object.hasOwn(HINTS,context)||!['imessage','slack','instagram_dm'].includes(platform))throw new RoomError('invalid_options',400);
  const text=maskPII(raw).replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ');
  return {text,context_hint:context,platform_format:platform,redacted:text!==raw};
}
function tokens(text){return new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]);}
function repetitive(a,b){
  const x=tokens(a),y=tokens(b),overlap=[...x].filter(w=>y.has(w)).length;
  return overlap/Math.max(x.size,y.size,1)>=0.85;
}
function selectCandidates(drafts,inputText){
  if(!Array.isArray(drafts))throw new RoomError('invalid_model_response');
  const kept=[],lanes=new Set();
  for(const d of drafts.slice(0,5)){
    if(!d||!LANES.some(l=>l.id===d.lane)||lanes.has(d.lane))continue;
    const text=cleanText(d.text);
    if(!validDraft(text)||repetitive(text,inputText)||kept.some(k=>repetitive(text,k.text)))continue;
    lanes.add(d.lane);kept.push({lane:d.lane,text});
  }
  return kept;
}
async function generate(input,options={}){
  const started=Date.now(),early=classifyBlock(input.text);
  if(early)return {status:early==='crisis'?'sensitive':'blocked',results:[],latency_ms:Date.now()-started};
  const key=options.key||process.env.LLM_API_KEY||process.env.OPENROUTER_API_KEY;
  if(!key)throw new RoomError('not_configured');
  const budget=options.budgetMs??Math.min(25000,Math.max(3000,Number(process.env.ROOM_BUDGET_MS)||12000));
  const controller=new AbortController();let onAbort;
  const timer=setTimeout(()=>controller.abort(),budget);
  const model=process.env.ROOM_WRITER_MODEL||'google/gemini-3.8-flash';
  const timings={};
  try{
    const aborted=new Promise((_,reject)=>{onAbort=()=>reject(new RoomError('pipeline_timeout'));controller.signal.addEventListener('abort',onAbort,{once:true});});
    const reply=await Promise.race([(options.call||callJSON)({stage:'generate',model,system:GENERATOR,data:{original_message:input.text,relationship_hint:HINTS[input.context_hint],platform:input.platform_format},key,signal:controller.signal,maxTokens:1800,temperature:1.05}),aborted]);
    timings.generate=Date.now()-started;
    const value=reply.value;
    if(!value||!['clear','crisis','block'].includes(value.safety))throw new RoomError('invalid_model_response');
    if(value.safety!=='clear')return {status:value.safety==='crisis'?'sensitive':'blocked',results:[],latency_ms:Date.now()-started};
    const candidates=selectCandidates(value.drafts,input.text);
    if(candidates.length!==LANES.length)throw new RoomError('not_enough_drafts');
    const profaneLead=candidates.findIndex(d=>hasProfanity(d.text));
    if(profaneLead<0)throw new RoomError('missing_profanity');
    // Keep the writer's highest-ranked profane option first; never rewrite a joke
    // or discard a complete round merely because another lane omitted a swear.
    if(profaneLead>0)candidates.unshift(candidates.splice(profaneLead,1)[0]);
    return {
      status:'success',request_id:randomUUID(),engine_version:VERSION,source:'model',latency_ms:Date.now()-started,input_text:input.text,
      results:candidates.map((d,i)=>({id:`draft_${i+1}`,lane:d.lane,lane_display:LANES.find(l=>l.id===d.lane).display,unsent_text:d.text})),
      timings_ms:timings,models:{generate:reply.model||model},candidate_count:candidates.length,model_calls:1,selection:'highest_ranked_profane_first',
      latency_target_ms:2500,latency_target_met:Date.now()-started<=2500,redacted:input.redacted
    };
  }catch(err){if(err instanceof RoomError){err.stage='generate';err.timings_ms={generate:Date.now()-started};err.latency_ms=Date.now()-started;}throw err;}
  finally{clearTimeout(timer);controller.signal.removeEventListener('abort',onAbort);controller.abort();}
}
module.exports={generate,validateRequest,selectCandidates,cleanText,wordCount,validDraft,hasProfanity,VERSION};
