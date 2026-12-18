const {feedbackRow,saveFeedback}=require('../lib/room/feedback');
const {createLimiter}=require('../lib/rateLimit');
function createHandler({save=saveFeedback,verify,limited=createLimiter({max:30})}={}){
  return async function(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'POST only'});}
    try{if(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host)return res.status(403).json({error:'Send feedback from Almost Sent.'});}catch{return res.status(403).json({error:'Invalid origin'});}
    const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
    if(limited(ip)){res.setHeader('Retry-After','60');return res.status(429).json({error:'Please wait a minute before sending more feedback.'});}
    let body;
    try{const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);if(!raw||Buffer.byteLength(raw)>6000)throw Error();body=JSON.parse(raw);}catch{return res.status(400).json({error:'That feedback could not be read.'});}
    const row=feedbackRow(body,verify);
    if(!row)return res.status(400).json({error:'Choose an impact and a share answer. If this draft is over seven days old, generate a new one.'});
    try{await save(row);return res.status(200).json({ok:true,receipt:row.id});}
    catch{console.warn(JSON.stringify({event:'feedback_save_failed'}));return res.status(503).json({error:'Feedback wasn’t confirmed. Your choices are still here—try Send feedback again.'});}
  };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
