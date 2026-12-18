const {metricsRow}=require('../lib/room/metrics');
const {saveFeedback:saveEvent}=require('../lib/room/feedback');
const {createLimiter}=require('../lib/rateLimit');
function createHandler({save=saveEvent,limited=createLimiter({max:60})}={}){
  return async function(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    if(req.method!=='POST')return res.status(405).json({ok:false});
    try{if(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host)return res.status(403).json({ok:false});}catch{return res.status(403).json({ok:false});}
    const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
    if(limited(ip))return res.status(429).json({ok:false});
    let body;
    try{const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);if(!raw||Buffer.byteLength(raw)>1024)throw Error();body=JSON.parse(raw);}catch{return res.status(400).json({ok:false});}
    const row=metricsRow(body);if(!row)return res.status(400).json({ok:false});
    try{await save(row);return res.status(200).json({ok:true});}
    catch{console.warn(JSON.stringify({event:'beta_metrics_save_failed'}));return res.status(503).json({ok:false});}
  };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
