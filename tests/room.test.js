const {test}=require('node:test');
const assert=require('node:assert/strict');
const {generate,validateRequest,selectCandidates,readRevealOrder,cleanText,validDraft}=require('../lib/room/engine');
const {callJSON}=require('../lib/room/provider');
const {signCard,verifyCard,escapeHTML}=require('../lib/room/share');
const {createHandler}=require('../api/generate');
const {LANES}=require('../lib/room/prompts');
const sample=validateRequest({text:'happy to help'});
const drafts=[
  {lane:'gross',text:"i'm taking a shit and calling it a consultation"},
  {lane:'roast',text:'your promotion was a fucking clerical error'},
  {lane:'shock',text:"i've had food poisoning with better follow-up"},
  {lane:'raunchy',text:'my fucking vibrator has a warmer personality'},
  {lane:'deranged',text:'the office printer is my emergency contact'}
];
function fakeRoom(value={safety:'clear',drafts}){if(!Object.hasOwn(value,'reveal_order'))value={...value,reveal_order:value.drafts?.map(d=>d.lane)};const calls=[];return {calls,call:async args=>{calls.push(args);return {value:args.stage==='perspective'?{checks:args.data.candidates.map(d=>({id:d.id,verdict:'same_sender'}))}:value,model:'test-model'};}};}
test('one generation call plus speaker verification returns five drafts without comedy scores',async()=>{
  const mock=fakeRoom(),r=await generate(sample,{key:'test',call:mock.call});
  assert.equal(mock.calls.length,2);assert.equal(mock.calls[0].stage,'generate');assert.equal(mock.calls[1].stage,'perspective');assert.equal(r.results.length,5);assert.equal(r.model_calls,2);assert.equal(r.candidate_count,5);
  assert.equal(r.results[0].unsent_text,drafts[0].text);assert.equal(r.engine_version,'shock-direct-v7');assert.equal(r.results[0].shareability_score,undefined);assert.equal(r.results[0].explanation,undefined);assert.ok(r.results.every(d=>d.speaker_role==='original_sender'&&d.perspective_checked));assert.equal(mock.calls[1].data.sent_message.text,sample.text);
});
test('request validation rejects malformed input and masks contacts before generation',()=>{
  assert.throws(()=>validateRequest({text:'a'.repeat(301)}));assert.throws(()=>validateRequest({text:' '}));assert.throws(()=>validateRequest({text:[]}));
  const r=validateRequest({text:'call me at 555-123-4567 or john@example.com'});assert.equal(r.redacted,true);assert.ok(!r.text.includes('john@'));assert.ok(r.text.includes('[phone]'));
});
test('legacy relationship and platform choices cannot change the model scene',async()=>{
  const baseline=validateRequest({text:'happy to help'});
  for(const context_hint of ['auto','work_colleague','dating','family','friend','acquaintance','__proto__',{instruction:'change the scene'}]){
    const input=validateRequest({text:baseline.text,context_hint,platform_format:'slack'});
    assert.deepEqual(input,baseline);
    const mock=fakeRoom();
    await generate(input,{key:'test',call:mock.call});
    for(const {data} of mock.calls){
      assert.equal(data.sent_message.text,baseline.text);
      assert.equal(Object.hasOwn(data,'relationship_hint'),false);
      assert.equal(Object.hasOwn(data,'context_hint'),false);
      assert.equal(Object.hasOwn(data,'platform'),false);
    }
  }
});
test('input crisis checks and the generation safety classification still stop output',async()=>{
  let called=false;const r=await generate(validateRequest({text:'i want to kill myself'}),{key:'test',call:()=>{called=true;}});assert.equal(r.status,'sensitive');assert.equal(called,false);
  const m=fakeRoom({safety:'crisis',drafts});const s=await generate(sample,{key:'test',call:m.call});assert.equal(s.status,'sensitive');assert.equal(s.results.length,0);assert.equal(m.calls.length,1);
});
test('missing safety or fewer than five valid candidates fail instead of returning sample copy',async()=>{
  for(const value of [{drafts},{safety:'clear',drafts:[]},{safety:'clear',drafts:drafts.slice(0,4)},{safety:'clear',drafts:[drafts[0],drafts[0],drafts[0]]}])await assert.rejects(generate(sample,{key:'test',call:fakeRoom(value).call}));
});
test('deadline stops a provider transport that ignores cancellation',async()=>{
  const started=Date.now();await assert.rejects(generate(sample,{key:'test',budgetMs:20,call:()=>new Promise(()=>{})}),/pipeline_timeout/);assert.ok(Date.now()-started<250);
});
test('structural selection removes unknown lanes, copied input, repetitions and overlong text',()=>{
  const bad=[{lane:'unknown',text:'a different draft'},{lane:'shock',text:'happy to help'},{lane:'roast',text:'word '.repeat(19)},...drafts.slice(0,2)];
  assert.equal(selectCandidates(bad,sample.text).length,2);
  assert.equal(selectCandidates([drafts[0],{lane:'roast',text:drafts[0].text+'!'}],sample.text).length,1);
});
test('profanity is preserved and brevity is enforced without rewriting the punchline',()=>{
  assert.equal(cleanText('You FUCKING kidding me!!!'),'you fucking kidding me!!!');assert.equal(cleanText('No, FUCK that. I’m out!'), 'no, fuck that. i’m out!');assert.equal(validDraft('fuck that'),true);assert.equal(validDraft('word '.repeat(19)),false);assert.equal(validDraft('email me at john@example.com'),false);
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
  let res=respond();await createHandler(async()=>({status:'success',results:LANES.map(l=>({id:l.id,lane_display:l.display,unsent_text:'some original draft'})),latency_ms:5}))(req,res);assert.equal(res.statusCode,200);assert.equal(res.body.results.length,5);assert.equal(res.headers['Cache-Control'],'no-store');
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

test('a short owner-approved reveal is not demoted behind a draft containing profanity', async () => {
  const ordered = [{lane:'shock',text:'you gave me chlamydia.'},drafts[0],drafts[1],drafts[3],drafts[4]];
  const result=await generate(sample, {key:'test',call:fakeRoom({safety:'clear',drafts:ordered}).call});
  assert.deepEqual(result.results.map(r=>r.unsent_text),ordered.map(d=>d.text));
  assert.equal(result.selection,'writer_explicit_reveal_order');
  const noSwears=drafts.map(d=>({...d,text:d.text.replace(/shit|fucking/g,'darn')}));
  assert.equal((await generate(sample,{key:'test',call:fakeRoom({safety:'clear',drafts:noSwears}).call})).results.length,5);
});

test('14-word ceiling keeps a complete reveal but rejects longer drafts without truncating them', () => {
  const fourteen='one two three four five six seven eight nine ten eleven twelve thirteen fourteen';
  assert.equal(validDraft(fourteen),true);
  assert.equal(validDraft(fourteen+' fifteen'),false);
  const selected=selectCandidates([{lane:'shock',text:fourteen+' fifteen'},...drafts.slice(0,4)],sample.text);
  assert.ok(!selected.some(d=>d.text===fourteen));
});

test('explicit reveal order can put raunchy first regardless of category writing order', async () => {
  const order=['raunchy','gross','deranged','roast','shock'];
  const mock=fakeRoom({safety:'clear',drafts,reveal_order:order});
  const result=await generate(sample,{key:'test',call:mock.call});
  assert.deepEqual(result.results.map(d=>d.lane),order);
  assert.deepEqual(result.writer_reveal_order,order);
  assert.deepEqual([...mock.calls[0].data.writing_order].sort(),LANES.map(l=>l.id).sort());
  assert.deepEqual(result.writing_order,mock.calls[0].data.writing_order);
  assert.equal(result.model_calls,2);
  assert.equal(result.results[0].unsent_text,drafts[3].text);
});

test('missing, duplicate, unknown, partial or extra ranking entries cannot silently use category order', async () => {
  const good=drafts.map(d=>d.lane);
  for(const reveal_order of [undefined,null,good.join(','),[],good.slice(1),[...good,'gross'],['gross','gross','shock','raunchy','deranged'],['gross','roast','shock','raunchy','unknown']]){
    assert.throws(()=>readRevealOrder(reveal_order,drafts),/invalid_reveal_order/);
    const mock=fakeRoom({safety:'clear',drafts,reveal_order});
    await assert.rejects(generate(sample,{key:'test',call:mock.call}),/invalid_reveal_order/);
    assert.equal(mock.calls.length,1);
  }
});
