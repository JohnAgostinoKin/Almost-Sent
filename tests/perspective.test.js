const {test}=require('node:test');
const assert=require('node:assert/strict');
const {generate,validateRequest}=require('../lib/room/engine');
const {readPerspectiveChecks}=require('../lib/room/perspective');
const {createHandler}=require('../api/generate');
const input=validateRequest({text:'can you pick me up?',context_hint:'friend'});
const drafts=[
  {lane:'gross',text:'come get me, this place smells like wet asshole.'},
  {lane:'roast',text:"i'm not your fucking uber."},
  {lane:'shock',text:'come get me before i shit in their flower bed.'},
  {lane:'deranged',text:'pick me up, i just proposed to a parking meter.'},
  {lane:'raunchy',text:'come get me, my dick has already made enough decisions.'}
];
const replacement={id:'candidate_2',lane:'roast',text:'come get me, you lazy bastard. bring pants.'};
function fixture({repairVerdict='same_sender',badChecks=false,repairValue,stallStage}={}){
  const calls=[];
  return {calls,call:async args=>{
    calls.push(args);
    if(args.stage===stallStage)return new Promise(()=>{});
    if(args.stage==='generate')return {value:{safety:'clear',drafts}};
    if(args.stage==='repair')return {value:repairValue||{replacements:[replacement]}};
    return {value:{checks:badChecks?[]:args.data.candidates.map(d=>({id:d.id,verdict:d.id==='candidate_2'?(args.stage==='perspective'?'recipient_reply':repairVerdict):'same_sender'}))}};
  }};
}
test('a recipient reply in slot two is replaced and independently rechecked before any reveal',async()=>{
  const mock=fixture(),result=await generate(input,{key:'test',call:mock.call});
  assert.deepEqual(mock.calls.map(c=>c.stage),['generate','perspective','repair','perspective_recheck']);
  assert.equal(result.results[1].unsent_text,replacement.text);
  assert.equal(result.results[0].unsent_text,drafts[0].text);
  assert.deepEqual(result.results.slice(2).map(d=>d.unsent_text),drafts.slice(2).map(d=>d.text));
  assert.equal(result.perspective_repair_count,1);assert.equal(result.model_calls,4);
  assert.ok(!JSON.stringify(result).includes(drafts[1].text));
  for(const call of mock.calls){assert.equal(call.data.sent_message.text,input.text);assert.equal(call.data.sent_message.speaker,'original_sender');assert.equal(call.data.draft_scene.time,'before_sent_message');}
  assert.deepEqual(mock.calls[2].data.rejected.map(d=>d.id),['candidate_2']);
  assert.deepEqual(mock.calls[3].data.candidates.map(d=>d.id),['candidate_2']);
});
test('a second role failure or uncertain role fails closed after one bounded repair',async()=>{
  for(const repairVerdict of ['recipient_reply','unclear']){
    const mock=fixture({repairVerdict});
    await assert.rejects(generate(input,{key:'test',call:mock.call}),/perspective_mismatch/);
    assert.equal(mock.calls.length,4);
  }
});
test('missing, duplicate, extra and unknown speaker checks never approve a candidate',()=>{
  const candidates=[{id:'a'},{id:'b'}];
  for(const checks of [[],[{id:'a',verdict:'same_sender'}],[{id:'a',verdict:'same_sender'},{id:'a',verdict:'same_sender'}],[{id:'a',verdict:'same_sender'},{id:'c',verdict:'same_sender'}],[{id:'a',verdict:'same_sender'},{id:'b',verdict:'probably'}]])assert.throws(()=>readPerspectiveChecks({checks},candidates));
  assert.deepEqual(readPerspectiveChecks({checks:[{id:'b',verdict:'same_sender'},{id:'a',verdict:'recipient_reply'}]},candidates).map(d=>d.id),['a']);
});
test('malformed verification or repairs cannot leak the rejected draft',async()=>{
  for(const options of [{badChecks:true},{repairValue:{replacements:[]}},{repairValue:{replacements:[{...replacement,id:'candidate_1'}]}},{repairValue:{replacements:[{...replacement,lane:'shock'}]}},{repairValue:{replacements:[{...replacement,text:'word '.repeat(19)}]}},{repairValue:{replacements:[{...replacement,text:drafts[0].text}]}},{repairValue:{replacements:[{...replacement,text:input.text}]}}]){
    const mock=fixture(options);await assert.rejects(generate(input,{key:'test',call:mock.call}));
  }
});
test('one overall deadline also bounds a stalled perspective check',async()=>{
  const mock=fixture({stallStage:'perspective'});
  await assert.rejects(generate(input,{key:'test',call:mock.call,budgetMs:25}),err=>err.code==='pipeline_timeout'&&err.stage==='perspective');
  assert.equal(mock.calls.length,2);
});
test('a wrong-speaker round is never signed or returned by the API',async()=>{
  const mock=fixture({repairVerdict:'recipient_reply'});
  const handler=createHandler(data=>generate(data,{key:'test',call:mock.call}));
  const res={setHeader(){},status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}};
  await handler({method:'POST',headers:{host:'localhost','x-forwarded-for':'perspective-test'},body:{text:input.text}},res);
  assert.equal(res.statusCode,503);assert.equal(res.body.code,'perspective_mismatch');assert.equal(res.body.results,undefined);
  assert.ok(!JSON.stringify(res.body).includes('uber'));assert.equal(res.body.share_card_url,undefined);
});
