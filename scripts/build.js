const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
async function main(){
  for(const dir of ['api','lib/room','assets']){
    for(const entry of await fs.readdir(dir,{withFileTypes:true}))if(entry.isFile()&&/\.(?:m?js)$/.test(entry.name))execFileSync(process.execPath,['--check',path.join(dir,entry.name)],{stdio:'inherit'});
  }
  await fs.mkdir('dist',{recursive:true});
  for(const name of ['index.html','privacy.html','rules.html','wall.html','admin-entries.html','manifest.webmanifest','og.png','assets','icons'])await fs.cp(name,path.join('dist',name),{recursive:true});
  await fs.copyFile('node_modules/mediabunny/dist/bundles/mediabunny.min.mjs','dist/assets/mediabunny.mjs');
  const html=await fs.readFile('index.html','utf8');
  for(const match of html.matchAll(/(?:src|href)="(\/(?:assets|icons)\/[^"?]+)"/g))await fs.access(`dist${match[1]}`);
  console.log('Build complete: static assets and JavaScript verified.');
}
main().catch(err=>{console.error(err);process.exitCode=1;});
