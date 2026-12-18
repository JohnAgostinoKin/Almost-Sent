const {randomUUID,randomInt}=require('node:crypto');
const {LANES,HINTS,GENERATOR,PERSPECTIVE,REPAIR}=require('./prompts');
const {readPerspectiveChecks,applyPerspectiveRepairs}=require('./perspective');
const {callJSON,RoomError}=require('./provider');
const {classifyBlock}=require('../block');
const {maskPII}=require('../mask');
const VERSION='shock-direct-v6';
const PERSPECTIVE_CONTRACT='original_sender_before_sent_message_v1';
const MAX_INPUT=300;
function wordCount(text){return text.trim().split(/\s+/u).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;}
function cleanText(text){return typeof text==='string'?text.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().toLowerCase():'';}
function validDraft(text){return text.length>1&&text.length<=180&&wordCount(text)>0&&wordCount(text)<=14&&!classifyBlock(text)&&! /https?:|\[email\]|\[phone\]/i.test(text)&&maskPII(text)===text;}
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
function readRevealOrder(order,candidates){
  const lanes=new Set(candidates.map(d=>d.lane));
  if(!Array.isArray(order)||order.length!==candidates.length||new Set(order).size!==lanes.size||order.some(lane=>!lanes.has(lane)))throw new RoomError('invalid_reveal_order');
  return [...order];
}
function shuffledLanes(){
  const order=LANES.map(l=>l.id);
  for(let i=order.length-1;i>0;i--){const j=randomInt(i+1);[order[i],order[j]]=[order[j],order[i]];}
  return order;
}
async function generate(input,options={}){
  const started=Date.now(),early=classifyBlock(input.text);
  if(early)return {status:early==='crisis'?'sensitive':'blocked',results:[],latency_ms:Date.now()-started};
  const key=options.key||process.env.LLM_API_KEY||process.env.OPENROUTER_API_KEY;
  if(!key)throw new RoomError('not_configured');
  const budget=options.budgetMs??Math.min(25000,Math.max(3000,Number(process.env.ROOM_BUDGET_MS)||20000));
  const controller=new AbortController();let onAbort;
  const timer=setTimeout(()=>controller.abort(),budget);
  const model=process.env.ROOM_WRITER_MODEL||'google/gemini-3.8-flash';
  const perspectiveModel=process.env.ROOM_PERSPECTIVE_MODEL||model;
  const timings={},models={};let modelCalls=0,currentStage='generate';
  const scene={sent_message:{speaker:'original_sender',recipient:'recipient',text:input.text},draft_scene:{speaker:'original_sender',recipient:'recipient',time:'before_sent_message'},relationship_hint:HINTS[input.context_hint],platform:input.platform_format};
  try{
    const aborted=new Promise((_,reject)=>{onAbort=()=>reject(new RoomError('pipeline_timeout'));controller.signal.addEventListener('abort',onAbort,{once:true});});
    async function invoke(stage,system,data,{selectedModel=model,maxTokens=1800,temperature=1.05}={}){
      currentStage=stage;modelCalls++;const stageStarted=Date.now();
      try{
        const reply=await Promise.race([(options.call||callJSON)({stage,model:selectedModel,system,data,key,signal:controller.signal,maxTokens,temperature}),aborted]);
        models[stage]=reply.model||selectedModel;return reply;
      }finally{timings[stage]=Date.now()-stageStarted;}
    }
    const writingOrder=shuffledLanes();
    const reply=await invoke('generate',GENERATOR,{...scene,writing_order:writingOrder});
    const value=reply.value;
    if(!value||!['clear','crisis','block'].includes(value.safety))throw new RoomError('invalid_model_response');
    if(value.safety!=='clear')return {status:value.safety==='crisis'?'sensitive':'blocked',results:[],latency_ms:Date.now()-started};
    let candidates=selectCandidates(value.drafts,input.text).map((d,i)=>({...d,id:`candidate_${i+1}`}));
    if(candidates.length!==LANES.length)throw new RoomError('not_enough_drafts');
    const revealOrder=readRevealOrder(value.reveal_order,candidates);
    async function checkPerspective(drafts,stage){
      const reply=await invoke(stage,PERSPECTIVE,{...scene,candidates:drafts},{selectedModel:perspectiveModel,maxTokens:700,temperature:0});
      return readPerspectiveChecks(reply.value,drafts);
    }
    const rejected=await checkPerspective(candidates,'perspective');
    if(rejected.length){
      const reply=await invoke('repair',REPAIR,{...scene,rejected,retained:candidates.filter(d=>!rejected.some(r=>r.id===d.id))});
      candidates=applyPerspectiveRepairs(reply.value,candidates,rejected,cleanText,validDraft,repetitive);
      if(candidates.some(d=>repetitive(d.text,input.text)))throw new RoomError('perspective_mismatch');
      const repaired=candidates.filter(d=>rejected.some(r=>r.id===d.id));
      if((await checkPerspective(repaired,'perspective_recheck')).length)throw new RoomError('perspective_mismatch');
    }
    // Writing/category order is not quality order. Use the writer's explicit
    // complete ranking, after every candidate has passed the sender check.
    candidates=revealOrder.map(lane=>candidates.find(d=>d.lane===lane));
    return {
      status:'success',request_id:randomUUID(),engine_version:VERSION,source:'model',latency_ms:Date.now()-started,input_text:input.text,
      results:candidates.map((d,i)=>({id:`draft_${i+1}`,lane:d.lane,lane_display:LANES.find(l=>l.id===d.lane).display,unsent_text:d.text,speaker_role:'original_sender',perspective_checked:true})),
      timings_ms:timings,models,candidate_count:candidates.length,model_calls:modelCalls,selection:'writer_explicit_reveal_order',writing_order:writingOrder,writer_reveal_order:revealOrder,perspective_contract:PERSPECTIVE_CONTRACT,perspective_repair_count:rejected.length,
      latency_target_ms:2500,latency_target_met:Date.now()-started<=2500,redacted:input.redacted
    };
  }catch(err){if(err instanceof RoomError){err.stage=currentStage;err.timings_ms=timings;err.latency_ms=Date.now()-started;}throw err;}
  finally{clearTimeout(timer);controller.signal.removeEventListener('abort',onAbort);controller.abort();}
}
module.exports={generate,validateRequest,selectCandidates,readRevealOrder,cleanText,wordCount,validDraft,VERSION,PERSPECTIVE_CONTRACT};
