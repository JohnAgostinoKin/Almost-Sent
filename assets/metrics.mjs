import {PUBLIC_BETA} from './release.mjs';
let sessionId,qa=false;
export function track(event,details={}){
  if(!PUBLIC_BETA||navigator.globalPrivacyControl===true)return;
  try{
    if(!sessionId){
      try{
        sessionId=sessionStorage.getItem('almostsent_beta_session');
        if(!/^[a-f0-9-]{36}$/i.test(sessionId||'')){sessionId=crypto.randomUUID();sessionStorage.setItem('almostsent_beta_session',sessionId);}
        if(new URLSearchParams(location.search).get('qa')==='1')sessionStorage.setItem('almostsent_beta_qa','1');
        qa=sessionStorage.getItem('almostsent_beta_qa')==='1';
      }catch{sessionId=crypto.randomUUID();qa=new URLSearchParams(location.search).get('qa')==='1';}
    }
    // No input text, generated text, URL, referrer, contacts or free-form fields.
    const body={id:crypto.randomUUID(),session_id:sessionId,event,qa,...details};
    fetch('/api/metrics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:true,signal:AbortSignal.timeout(8000)}).catch(()=>{});
  }catch{}
}
