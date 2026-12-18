const {test}=require('node:test');
const assert=require('node:assert/strict');
const {signFeedback,verifyFeedback,feedbackRow,saveFeedback}=require('../lib/room/feedback');
const {createHandler}=require('../api/feedback');
const key='feedback-fixture-key',now=1000000;
const payload={request_id:'11111111-1111-4111-8111-111111111111',input_text:'happy to help',engine_version:'shock-direct-v6',models:{generate:'fixture-model'}};
const draft={id:'draft_1',lane:'gross',unsent_text:"i'm taking a shit and calling it a consultation"};
const token=signFeedback(payload,draft,1,key,now),verify=t=>verifyFeedback(t,key,now);
const body={token,device_id:'22222222-2222-4222-8222-222222222222',impact:3,share:'yes',flags:['too_long'],notes:'Stop at the payoff.'};
const respond=()=>({statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;}});
const req={method:'POST',headers:{host:'localhost:3000',origin:'http://localhost:3000'},body};

test('feedback binds exact source and version; tampered, expired and share-purpose tokens fail',()=>{
  assert.equal(verify(token).draft,draft.unsent_text);assert.equal(verify(token).model,'fixture-model');
  assert.equal(verify(token+'x'),null);assert.equal(verifyFeedback(token,key,now+8*86400000),null);
  assert.equal(verify(require('../lib/room/share').signCard({sent:'hi',draft:'no',lane:'Shock'},key,now)),null);
  const row=feedbackRow({...body,sent:'forged text',engine:'fake',notes:'call 555-123-4567'},verify);
  assert.equal(row.meta.sent,payload.input_text);assert.equal(row.meta.engine,payload.engine_version);assert.equal(row.meta.notes,'call [phone]');assert.equal(row.meta.token,undefined);
});
test('feedback requires deliberate valid ratings and retry IDs do not duplicate a draft',()=>{
  for(const change of [{impact:null},{impact:'3'},{impact:5},{share:''},{flags:['invented']},{notes:'x'.repeat(401)},{device_id:'nope'}])assert.equal(feedbackRow({...body,...change},verify),null);
  const a=feedbackRow(body,verify),b=feedbackRow({...body,notes:'retry'},verify);assert.equal(a.id,b.id);
  assert.notEqual(a.id,feedbackRow({...body,device_id:'33333333-3333-4333-8333-333333333333'},verify).id);
});
test('storage confirms writes, ignores duplicate IDs, and reports configuration or provider failure',async()=>{
  let received;await saveFeedback(feedbackRow(body,verify),{url:'https://fixture.invalid/',key:'fixture',fetchImpl:async(url,options)=>{received={url,options};return {ok:true};}});
  assert.ok(received.url.endsWith('/events?on_conflict=id'));assert.match(received.options.headers.Prefer,/ignore-duplicates/);
  await assert.rejects(saveFeedback({}, {url:'',key:''}));
  await assert.rejects(saveFeedback({}, {url:'https://fixture.invalid',key:'fixture',fetchImpl:async()=>({ok:false})}));
});
test('feedback API acknowledges only saved data and rejects cross-origin or malformed requests',async()=>{
  let stored;const handler=createHandler({verify,limited:()=>false,save:async row=>{stored=row;}});
  let res=respond();await handler(req,res);assert.equal(res.statusCode,200);assert.equal(res.body.receipt,stored.id);
  for(const change of [{method:'GET'},{headers:{...req.headers,origin:'https://evil.invalid'}},{headers:{host:'localhost:3000'}},{body:'not json'},{body:'x'.repeat(6001)},{body:{...body,token:'fake'}}]){
    res=respond();stored=null;await handler({...req,...change},res);assert.ok(res.statusCode>=400);assert.equal(stored,null);
  }
  res=respond();await createHandler({verify,limited:()=>false,save:async()=>{throw Error('secret');}})(req,res);assert.equal(res.statusCode,503);assert.equal(res.body.ok,undefined);assert.ok(!res.body.error.includes('secret'));
  res=respond();await createHandler({verify,limited:()=>true})(req,res);assert.equal(res.statusCode,429);
});
