import assert from 'node:assert/strict';
import {hash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const files=readdirSync('dist',{withFileTypes:true}).map(entry=>{
  const name=entry.name;
  const asset=/^[\w-]+\.(?:css|mjs|png|woff)$/.test(name);
  assert(entry.isFile() && (asset || name==='index.html' || name==='app.webmanifest'),
    'Unexpected file or directory in static build: '+name);
  return name;
});
const html=readFileSync('dist/index.html','utf8');
const version=/src=["']\.\/app\.mjs\?v=([a-f0-9]{16})["']/.exec(html)?.[1];
assert(version,'Missing build version on app.mjs');
for (const name of files) {
  if(!/\.(html|mjs|css|webmanifest)$/.test(name))continue;
  const data=readFileSync('dist/'+name,'utf8');
  assert(!data.includes("fetch('/feeds/"));
  if(name.endsWith('.mjs'))execFileSync(process.execPath,['--check','dist/'+name]);
  if(name==='build-feeds.mjs')continue;
  for(const [,target,query] of data.matchAll(/['"]\.\/([\w.-]+\.(?:mjs|webmanifest|css|png|woff))(\?[^'"]*)?['"]/g)){
    assert(files.includes(target),name+' missing '+target);
    const expected=/\.(png|woff)$/.test(target)
      ? hash('sha256',readFileSync('dist/'+target)).slice(0,16) : version;
    assert.equal(query,'?v='+expected,name+' has a stale or missing version for '+target);
  }
}
for(const name of ['index.html','app.webmanifest','icon.png','ground.png','front.png','cabin.png','lights.png','app.mjs','style.css','hubberts-regular.woff','hubberts-bold.woff'])
  assert(files.includes(name),name);
console.log('Verified static site and client-side modules');
