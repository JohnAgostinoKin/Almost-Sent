// Run against your own preview. Fixtures are fictional; never benchmark private conversations.
const fs=require('node:fs/promises');
const fixtures=require('../bake/room-archetypes.json');
const groups=Object.values(Object.groupBy(fixtures,c=>c.context_hint));
const cases=Array.from({length:Math.max(...groups.map(g=>g.length))},(_,i)=>groups.flatMap(g=>g[i]?[g[i]]:[])).flat();
const args=process.argv.slice(2),value=(flag,fallback)=>{const i=args.indexOf(flag);return i<0?fallback:args[i+1];};
async function main(){
  const endpoint=value('--url',process.env.ROOM_BENCHMARK_URL||'http://localhost:3000');
  const count=Math.min(50,Math.max(1,Number(value('--limit','5'))));
  const out=value('--out','artifacts/room-benchmark.json');
  const results=[];
  for(const item of cases.slice(0,count)){
    const started=Date.now();
    try{
      const response=await fetch(`${endpoint.replace(/\/$/,'')}/api/generate`,{method:'POST',headers:{'Content-Type':'application/json',...(process.env.VERCEL_BYPASS_TOKEN?{'x-vercel-protection-bypass':process.env.VERCEL_BYPASS_TOKEN}:{})},body:JSON.stringify({text:item.text}),signal:AbortSignal.timeout(28000)});
      const body=await response.json();results.push({id:item.id,text:item.text,context_hint:item.context_hint,http_status:response.status,elapsed_ms:Date.now()-started,...body});
      console.log(`${item.id} ${response.status} ${body.status||body.code} ${Date.now()-started}ms`);
    }catch(err){results.push({id:item.id,text:item.text,status:'transport_error',elapsed_ms:Date.now()-started,error:err.name});}
    // Respect the preview's per-instance rate guard for larger samples.
    if(results.length%6===0&&results.length<count)await new Promise(r=>setTimeout(r,61000));
  }
  const times=results.filter(r=>r.status==='success').map(r=>r.elapsed_ms).sort((a,b)=>a-b);
  const report={created_at:new Date().toISOString(),engine:results.find(r=>r.engine_version)?.engine_version||'unknown',source:'fictional archetypes, not a validated viral dataset',attempts:results.length,successes:times.length,median_ms:times.length?times[Math.floor(times.length/2)]:null,p95_ms:times.length?times[Math.ceil(times.length*.95)-1]:null,under_2500:times.filter(t=>t<=2500).length,owner_quality_ratings:0,results};
  await fs.mkdir(require('node:path').dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(report,null,2)+'\n');console.log(`Saved ${results.length} attempts to ${out}`);
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
