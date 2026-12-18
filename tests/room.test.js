const {test}=require('node:test');
const assert=require('node:assert/strict');
const {generate,validateRequest,rankCandidates,cleanText,validDraft}=require('../lib/room/engine');
const {callJSON}=require('../lib/room/provider');
const {signCard,verifyCard,escapeHTML}=require('../lib/room/share');
const {createHandler}=require('../api/generate');
const {LANES}=require('../lib/room/prompts');
const sample=validateRequest({text:'let’s catch up soon',context_hint:'friend'});
function fakeRoom(overrides={}) {
  const calls=[];let active=0,peak=0;
  const call=async args=>{
    calls.push(args.stage);
    if(overrides[args.stage])return overrides[args.stage](args);
    let value;
    if(args.stage==='extract')value={relationship_context:'Friendship',surface_meaning:'meet soon',hidden_subtext:'avoid making a specific plan',power_dynamic:'mutual deflection',key_trigger_word:'soon',safety:'clear'};
    else if(args.stage.startsWith('writer_')){active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,3));active--;const lane=args.stage.slice(7);value={drafts:lane==='dry_minimalist'?['let’s keep this hypothetical','i prefer our imaginary plans','please forget this by tomorrow']:[`i gave ${lane} exactly one afternoon`,`my ${lane} calendar is a polite fiction`,`i keep ${lane} pencilled in permanently`]};}
    else if(args.stage==='edit')value={drafts:args.data.drafts.map(d=>({id:d.id,text:d.text}))};
    else value={ratings:args.data.drafts.map(d=>({id:d.id,safe:true,fits:true,relatability:8,specificity:7,aesthetic_polish:9,non_cringe:8,explanation:'A plausible avoidance admission.'}))};
    return {value,model:'test-model'};
  };return {call,calls,get peak(){return peak;}};
}
test('complete four-stage room runs writers concurrently and returns three distinct lanes',async()=>{
  const mock=fakeRoom();const r=await generate(sample,{key:'test',call:mock.call});
  assert.equal(mock.peak,4);assert.equal(mock.calls.length,7);assert.equal(r.results.length,3);assert.equal(new Set(r.results.map(d=>d.lane)).size,3);assert.equal(r.candidate_count,12);assert.equal(r.source,'model');assert.equal(r.results[0].shareability_score,7.9);
});
test('request validation rejects malformed options and masks contacts before model work',()=>{
  assert.throws(()=>validateRequest({text:'a'.repeat(301)}));assert.throws(()=>validateRequest({text:'x',context_hint:'__proto__'}));assert.throws(()=>validateRequest({text:[]}));
  const r=validateRequest({text:'call me at 555-123-4567 or john@example.com'});assert.equal(r.redacted,true);assert.ok(!r.text.includes('john@'));assert.ok(r.text.includes('[phone]'));
});
test('hard safety stop never invokes a writer and semantic crisis stops after extraction',async()=>{
  let called=false;const r=await generate(validateRequest({text:'i want to kill myself'}),{key:'test',call:()=>{called=true;}});assert.equal(r.status,'sensitive');assert.equal(called,false);
  const m=fakeRoom({extract:async()=>({value:{safety:'crisis'}})});const s=await generate(sample,{key:'test',call:m.call});assert.equal(s.status,'sensitive');assert.deepEqual(m.calls,['extract']);
});
test('missing safety and failed judge fail closed instead of showing unjudged copy',async()=>{
  const m=fakeRoom({judge:async()=>({value:{ratings:[]}})});await assert.rejects(generate(sample,{key:'test',call:m.call}),/not_enough_drafts/);
  const n=fakeRoom({extract:async()=>({value:{relationship_context:'Friendship'}})});await assert.rejects(generate(sample,{key:'test',call:n.call}),/invalid_model_response/);
});
test('one failed writer can use other lanes; deadline aborts a transport that ignores signals',async()=>{
  const m=fakeRoom({writer_corporate_cynic:async()=>{throw Error('failed')}});const r=await generate(sample,{key:'test',call:m.call});assert.equal(r.results.length,3);assert.equal(r.writer_failures,1);
  const slow=fakeRoom({writer_corporate_cynic:()=>new Promise(()=>{})});const partial=await generate(sample,{key:'test',call:slow.call,writerBudgetMs:20});assert.equal(partial.results.length,3);assert.equal(partial.writer_failures,1);
  const started=Date.now();await assert.rejects(generate(sample,{key:'test',budgetMs:20,call:()=>new Promise(()=>{})}),/pipeline_timeout/);assert.ok(Date.now()-started<250);
});
test('judge rejects unknown, duplicate, unsafe, out-of-range and wrong-speaker results',()=>{
  const candidates=[{id:'a',lane:'dry_minimalist',text:'let’s keep this hypothetical'},{id:'b',lane:'hyper_neurotic',text:'other'}];
  const good={id:'a',safe:true,fits:true,relatability:9,specificity:8,aesthetic_polish:9,non_cringe:8,explanation:'specific'};
  assert.equal(rankCandidates(candidates,[['a',true,true,9,8,9,8,'specific']])[0].shareability_score,8.6);assert.equal(rankCandidates(candidates,[['a','true',true,9,8,9,8,'specific']]).length,0);assert.equal(rankCandidates(candidates,[good]).length,1);assert.equal(rankCandidates(candidates,[good,good]).length,0);
  for(const change of [{safe:false},{fits:false},{relatability:11},{specificity:'9'},{id:'unknown'}])assert.equal(rankCandidates(candidates,[{...good,...change}]).length,0);
});
test('cadence preserves a complete short draft and enforces deadpan boundaries',()=>{
  assert.equal(cleanText('Honestly, I meant next year!!!'),'i meant next year');assert.equal(validDraft('one two three','dry_minimalist'),true);assert.equal(validDraft('one two','dry_minimalist'),false);assert.equal(validDraft('one two three?','dry_minimalist'),false);assert.equal(validDraft('word '.repeat(25),'hyper_neurotic'),false);
});
test('signed public cards reject tampering and expiration and do not carry contacts',()=>{
  const now=1000000,token=signCard({sent:'hi john@example.com',draft:'not today',lane:'Deadpan'},'test-key',now);assert.equal(verifyCard(token,'test-key',now).sent,'hi [email]');assert.equal(verifyCard(token+'x','test-key',now),null);assert.equal(verifyCard(token,'wrong',now),null);assert.equal(verifyCard(token,'test-key',now+8*86400000),null);assert.equal(escapeHTML('<script>"&'), '&lt;script&gt;&quot;&amp;');
});
test('provider uses only final assistant content and propagates cancellation',async()=>{
  await assert.rejects(callJSON({model:'test',system:'x',data:{},key:'k',signal:new AbortController().signal,fetchImpl:async()=>({ok:true,json:async()=>({choices:[{message:{reasoning:'{"drafts":["private"]}'}}]})})}),/invalid_model_response/);
});
test('API handles invalid input, hostile origins, provider errors and successful contract',async()=>{
  const respond=()=>({headers:{},statusCode:200,setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;},end(){}});
  const req={method:'POST',headers:{host:'localhost:3000',origin:'http://localhost:3000','x-forwarded-for':'api-test'},body:{text:'hello'}};
  let res=respond();await createHandler(async()=>({status:'success',results:LANES.slice(0,3).map(l=>({id:l.id,lane_display:l.display,unsent_text:'some original draft'})),latency_ms:5}))(req,res);assert.equal(res.statusCode,200);assert.equal(res.body.results.length,3);assert.equal(res.headers['Cache-Control'],'no-store');
  res=respond();await createHandler()({...req,headers:{...req.headers,origin:'https://attacker.invalid'}},res);assert.equal(res.statusCode,403);
  res=respond();await createHandler()({...req,body:'invalid json'},res);assert.equal(res.statusCode,400);
  res=respond();await createHandler(async()=>{throw Error('private credential detail')})(req,res);assert.equal(res.statusCode,503);assert.ok(!JSON.stringify(res.body).includes('credential'));
});
test('video sequence types, backspaces and delivers exactly the original polite text',async()=>{
  const {typingFrame,videoEncodingProfile}=await import('../assets/cards.mjs');const card={sent:'sounds good',draft:'i would rather not'};
  assert.equal(typingFrame(0,card).text,'');assert.equal(typingFrame(1.6,card).text,card.draft);assert.ok(typingFrame(2,card).text.length<card.draft.length);assert.equal(typingFrame(4,card).text,card.sent);assert.equal(typingFrame(4,card).sent,true);
  assert.equal((await videoEncodingProfile(async c=>c==='vp9',async c=>c==='opus')).type,'video/webm');assert.equal((await videoEncodingProfile(async()=>true,async()=>true)).type,'video/mp4');assert.equal(await videoEncodingProfile(async()=>false,async()=>false),null);
});
test('public share HTML escapes user-controlled text and OG is a real 1200×630 PNG',async()=>{
  const previous=process.env.SHARE_SIGNING_SECRET;process.env.SHARE_SIGNING_SECRET='fixture-only';
  try {
    const token=signCard({sent:'<script>alert("x")</script>',draft:'not today',lane:'Deadpan'});
    let html;require('../api/card')({query:{token}},{setHeader(){},status(){return this;},send(s){html=s;}});
    assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>alert'));assert.ok(html.includes('og:image'));
    let png;await require('../api/og')({query:{token}},{setHeader(){},status(){return this;},send(b){png=b;}});
    assert.ok(Buffer.isBuffer(png));assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),1200);assert.equal(png.readUInt32BE(20),630);
  } finally {if(previous===undefined)delete process.env.SHARE_SIGNING_SECRET;else process.env.SHARE_SIGNING_SECRET=previous;}
});
