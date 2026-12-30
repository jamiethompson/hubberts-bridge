import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const files=readdirSync('dist',{withFileTypes:true}).map(entry=>{
  const name=entry.name;
  const asset=/^[\w-]+\.(?:css|mjs|png|woff)$/.test(name);
  assert(entry.isFile() && (asset || name==='index.html' || name==='app.webmanifest'),
    'Unexpected file or directory in static build: '+name);
  return name;
});
for (const name of files) {
  if(!name.endsWith('.mjs') && name!=='index.html')continue;
  const data=readFileSync('dist/'+name,'utf8');
  assert(!data.includes("fetch('/feeds/"));
  if(name.endsWith('.mjs'))execFileSync(process.execPath,['--check','dist/'+name]);
  for(const match of data.matchAll(/['"]\.\/([\w.-]+\.(mjs|webmanifest|css|png|woff))['"]/g))
    assert(existsSync('dist/'+match[1]),name+' missing '+match[1]);
}
for(const name of ['index.html','app.webmanifest','icon.png','ground.png','front.png','cabin.png','lights.png','app.mjs','style.css','hubberts-regular.woff','hubberts-bold.woff'])
  assert(files.includes(name),name);
console.log('Verified static site and client-side modules');
