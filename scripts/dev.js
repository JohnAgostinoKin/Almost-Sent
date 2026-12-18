const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const handlers = {'/api/generate':require('../api/generate'),'/api/draft':require('../api/draft'),'/api/card':require('../api/card'),'/api/og':require('../api/og')};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');req.query=Object.fromEntries(url.searchParams);
  res.status=n=>{res.statusCode=n;return res;};res.json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};res.send=value=>res.end(value);
  let pathname=url.pathname;
  if(pathname.startsWith('/c/')){req.query.token=pathname.slice(3);pathname='/api/card';}
  if(handlers[pathname]) {
    let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>4096){res.status(413).json({error:'Text too long'});return;}chunks.push(chunk);}
    req.body=Buffer.concat(chunks).toString('utf8');
    try{await handlers[pathname](req,res);}catch{if(!res.headersSent)res.status(500).json({error:'Request failed'});else res.end();}return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.status(405).end();return;}
  const aliases={'/':'/index.html','/privacy':'/privacy.html','/rules':'/rules.html','/wall':'/wall.html','/admin/entries':'/admin-entries.html'};
  pathname=aliases[pathname]||pathname;
  if(!/^\/(?:index\.html|privacy\.html|rules\.html|wall\.html|admin-entries\.html|og\.png|manifest\.webmanifest|assets\/[\w.-]+|icons\/[\w.-]+)$/.test(pathname)){res.status(404).end('Not found');return;}
  try{const data=await fs.readFile(path.join(root,pathname));res.setHeader('Content-Type',types[path.extname(pathname)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(req.method==='HEAD'?undefined:data);}catch{res.status(404).end('Not found');}
}).listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Almost Sent development server ready'));
