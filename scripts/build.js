const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const {releaseConfig}=require('../lib/release');
async function main(){
  for(const dir of ['api','lib/room','assets','review']){
    for(const entry of await fs.readdir(dir,{withFileTypes:true}))if(entry.isFile()&&/\.(?:m?js)$/.test(entry.name))execFileSync(process.execPath,['--check',path.join(dir,entry.name)],{stdio:'inherit'});
  }
  await fs.mkdir('dist',{recursive:true});
  for(const name of ['index.html','privacy.html','rules.html','wall.html','admin-entries.html','manifest.webmanifest','og.png','assets','icons'])await fs.cp(name,path.join('dist',name),{recursive:true});
  await fs.copyFile('node_modules/mediabunny/dist/bundles/mediabunny.min.mjs','dist/assets/mediabunny.mjs');
  const release=releaseConfig(process.env.VERCEL_ENV);
  await fs.writeFile('dist/assets/release.mjs',Object.entries(release).map(([key,value])=>`export const ${key} = ${JSON.stringify(value)};`).join('\n')+'\n');
  // Owner testing lives on previews only; remove any stale generated review files.
  await fs.rm('dist/review',{recursive:true,force:true});
  if(process.env.VERCEL_ENV !== 'production'){
    const batch=JSON.parse(await fs.readFile('bake/shock-rating-batch.json','utf8'));
    if(batch.rows?.length !== 25 || new Set(batch.rows.map(row=>row.id)).size !== 25)throw new Error('Owner review requires the complete 25-case batch.');
    await fs.cp('review','dist/review',{recursive:true});
    await fs.copyFile('bake/shock-rating-batch.json','dist/review/batch.json');
    await fs.copyFile('bake/archive/shock-2026-12-18-01.json','dist/review/baseline.json');
    await fs.copyFile('bake/archive/shock-2026-12-18-02.json','dist/review/round2.json');
  }
  const html=await fs.readFile('index.html','utf8');
  for(const match of html.matchAll(/(?:src|href)="(\/(?:assets|icons)\/[^"?]+)"/g))await fs.access(`dist${match[1]}`);
  console.log('Build complete: static assets and JavaScript verified.');
}
main().catch(err=>{console.error(err);process.exitCode=1;});
