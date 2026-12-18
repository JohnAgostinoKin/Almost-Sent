const {test}=require('node:test');
const assert=require('node:assert/strict');
const {releaseConfig}=require('../lib/release');
const {appOrigin}=require('../lib/room/share');
const {metricsRow}=require('../lib/room/metrics');
const {createHandler}=require('../api/metrics');
const id='11111111-1111-4111-8111-111111111111',session_id='22222222-2222-4222-8222-222222222222',request_id='33333333-3333-4333-8333-333333333333';
const base={id,session_id,qa:true};
test('production beta keeps every reveal and card free while only production enables public links',async()=>{
  const {createRound,revealNext,unlockCard}=await import('../assets/access.mjs');
  const payload={perspective_contract:'original_sender_before_sent_message_v1',results:['shock','roast','gross','deranged','raunchy'].map((lane,i)=>({id:String(i),lane,speaker_role:'original_sender',perspective_checked:true}))};
  for(const environment of ['production','preview',undefined]){
    const release=releaseConfig(environment),round=createRound(payload,false,release.BETA),wallet={balance:0};
    for(let i=0;i<5;i++){if(i)revealNext(round,wallet);assert.equal(unlockCard(round,wallet,String(i)),0);}
    assert.equal(round.revealed,5);assert.equal(wallet.balance,0);assert.equal(release.PUBLIC_BETA,environment==='production');
  }
});
test('production card links use the public domain instead of protected deployment hosts',()=>{
  const keys=['VERCEL_ENV','VERCEL_URL','PUBLIC_APP_URL'],before=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  try{
    delete process.env.PUBLIC_APP_URL;process.env.VERCEL_ENV='production';process.env.VERCEL_URL='protected-preview.vercel.app';
    assert.equal(appOrigin(),'https://almostsent.app');
    process.env.VERCEL_ENV='preview';assert.equal(appOrigin(),'https://protected-preview.vercel.app');
    process.env.PUBLIC_APP_URL='https://custom.example/';assert.equal(appOrigin(),'https://custom.example');
  }finally{for(const key of keys){if(before[key]===undefined)delete process.env[key];else process.env[key]=before[key];}}
});
test('beta metrics accept only bounded text-free events and preserve retry IDs',()=>{
  const events=[{event:'beta_visit',surface:'app'},{event:'beta_visit',surface:'card'},{event:'beta_round',outcome:'success',request_id},{event:'beta_round',outcome:'timeout'},{event:'beta_reveal',request_id,position:2},{event:'beta_export',request_id,position:1,example:false,format:'link',action:'link_copy'},{event:'beta_export',position:1,example:true,format:'image',action:'download_started'}];
  for(const event of events){
    const body={...base,...event},row=metricsRow(body);assert.ok(row);assert.equal(row.id,id);assert.equal(row.device_id,session_id);assert.equal(row.meta.qa,true);
    for(const field of ['text','draft','sent','url','referrer','email','meta'])assert.equal(metricsRow({...body,[field]:'private content'}),null);
  }
  const visit={...base,event:'beta_visit',surface:'app'};
  for(const change of [{id:{}},{session_id:'email@example.com'},{event:{toString:null}},{event:'__proto__'},{surface:'https://private.example'},{qa:'true'}])assert.equal(metricsRow({...visit,...change}),null);
  assert.equal(metricsRow({...base,event:'beta_round',outcome:'success'}),null);
  assert.equal(metricsRow({...base,event:'beta_reveal',request_id,position:6}),null);
  assert.equal(metricsRow({...base,event:'beta_export',request_id,position:1,example:false,format:'link',action:'share_completed'}),null);
});
test('metrics storage is same-origin, bounded and never acknowledges failed writes',async()=>{
  const req={method:'POST',headers:{host:'almostsent.app',origin:'https://almostsent.app'},body:{...base,event:'beta_visit',surface:'app'}};
  const response=()=>({statusCode:200,setHeader(){},status(n){this.statusCode=n;return this;},json(v){this.body=v;return this;}});
  let stored;const handler=createHandler({limited:()=>false,save:async row=>{stored=row;}});
  let res=response();await handler(req,res);assert.equal(res.statusCode,200);assert.equal(stored.event,'beta_visit');
  for(const change of [{method:'GET'},{headers:{host:'almostsent.app'}},{headers:{...req.headers,origin:'https://evil.example'}},{body:'x'.repeat(1025)},{body:{...req.body,text:'do not save'}}]){
    stored=null;res=response();await handler({...req,...change},res);assert.ok(res.statusCode>=400);assert.equal(stored,null);
  }
  res=response();await createHandler({limited:()=>false,save:async()=>{throw Error('private');}})(req,res);assert.equal(res.statusCode,503);assert.equal(res.body.ok,false);
  res=response();await createHandler({limited:()=>true})(req,res);assert.equal(res.statusCode,429);
});
