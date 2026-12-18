const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const handlers = {'/api/generate':require('../api/generate'),'/api/draft':require('../api/draft'),'/api/card':require('../api/card'),'/api/og':require('../api/og'),'/api/feedback':require('../api/feedback'),'/api/metrics':require('../api/metrics')};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');req.query=Object.fromEntries(url.searchParams);
  res.status=n=>{res.statusCode=n;return res;};res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};res.send=value=>res.end(value);
  let pathname=url.pathname;
  if(pathname==='/__preview/mobile'){
    const width=Math.max(320,Math.min(430,Number(url.searchParams.get('width'))||390));
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end(`<title>Almost Sent · local mobile layout check</title><style>body{margin:20px;background:#ddd}iframe{display:block;border:0;width:${width}px;height:844px}</style><iframe title="Mobile layout preview" src="/"></iframe>`);
  }
  if(pathname.startsWith('/c/')){req.query.token=pathname.slice(3);pathname='/api/card';}
  if(handlers[pathname]) {
    let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>4096){res.status(413).json({error:'Text too long'});return;}chunks.push(chunk);}
    req.body=Buffer.concat(chunks).toString('utf8');
    try{await handlers[pathname](req,res);}catch{if(!res.headersSent)res.status(500).json({error:'Request failed'});else res.end();}return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.status(405).end();return;}
  const aliases={'/':'/index.html','/privacy':'/privacy.html','/rules':'/rules.html','/wall':'/wall.html','/admin/entries':'/admin-entries.html','/review/':'/review/index.html'};
  pathname=aliases[pathname]||pathname;
  if(!/^\/(?:index\.html|privacy\.html|rules\.html|wall\.html|admin-entries\.html|og\.png|manifest\.webmanifest|assets\/[\w.-]+|icons\/[\w.-]+|review\/(?:index\.html|app\.mjs|model\.mjs|review\.css|batch\.json|baseline\.json|round2\.json))$/.test(pathname)){res.status(404).end('Not found');return;}
  try{const source=pathname==='/assets/mediabunny.mjs'?path.join(root,'node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'):pathname==='/review/batch.json'?path.join(root,'bake/shock-rating-batch.json'):pathname==='/review/baseline.json'?path.join(root,'bake/archive/shock-2026-12-18-01.json'):pathname==='/review/round2.json'?path.join(root,'bake/archive/shock-2026-12-18-02.json'):path.join(root,pathname);const data=await fs.readFile(source);res.setHeader('Content-Type',types[path.extname(pathname)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(req.method==='HEAD'?undefined:data);}catch{res.status(404).end('Not found');}
}).listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Almost Sent development server ready'));
