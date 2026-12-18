const {BUILD}=require('../release');
const {VERSION}=require('./engine');
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const uuid=value=>typeof value==='string'&&UUID.test(value);
const FIELDS={
  beta_visit:['surface'],
  beta_round:['outcome','request_id'],
  beta_reveal:['request_id','position'],
  beta_export:['request_id','position','example','format','action']
};
function metricsRow(body){
  if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.event!=='string'||!Object.hasOwn(FIELDS,body.event))return null;
  const allowed=new Set(['id','session_id','event','qa',...FIELDS[body.event]]);
  if(Object.keys(body).some(k=>!allowed.has(k))||!uuid(body.id)||!uuid(body.session_id)||typeof body.qa!=='boolean')return null;
  const meta={schema_version:1,build:BUILD,engine:VERSION,qa:body.qa||process.env.VERCEL_ENV!=='production'};
  if(body.event==='beta_visit'){
    if(!['app','card'].includes(body.surface))return null;
    meta.surface=body.surface;
  }
  if(body.event==='beta_round'){
    if(!['success','error','blocked','timeout'].includes(body.outcome))return null;
    if(body.outcome==='success'?!uuid(body.request_id):body.request_id!==undefined)return null;
    meta.outcome=body.outcome;
  }
  if(body.event==='beta_reveal'&&(!uuid(body.request_id)||!Number.isInteger(body.position)||body.position<2||body.position>5))return null;
  if(body.event==='beta_export'){
    if(typeof body.example!=='boolean'||!Number.isInteger(body.position)||body.position<1||body.position>5)return null;
    if(body.example?body.request_id!==undefined:!uuid(body.request_id))return null;
    if(!['image','video','link'].includes(body.format)||!['download_started','share_completed','link_copy'].includes(body.action))return null;
    if((body.format==='link')!==(body.action==='link_copy')||body.format==='link'&&body.example)return null;
    meta.example=body.example;meta.format=body.format;meta.action=body.action;
  }
  if(body.request_id!==undefined)meta.request_id=body.request_id.toLowerCase();
  if(body.position!==undefined)meta.position=body.position;
  return {id:body.id.toLowerCase(),device_id:body.session_id.toLowerCase(),event:body.event,meta};
}
module.exports={metricsRow};
