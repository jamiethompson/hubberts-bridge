import {hash, randomBytes} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

// A scheduled build can change the timetables without a new commit. Give
// every module the same version, including worker and dynamic imports.
const build=randomBytes(8).toString('hex');
const files=readdirSync('dist');
const versions=new Map();
for(const name of files){
  if(/\.(png|woff)$/.test(name)){
    versions.set(name,hash('sha256',readFileSync(join('dist',name))).slice(0,16));
  }else if(/\.(mjs|css|webmanifest)$/.test(name)){
    versions.set(name,build);
  }
}

// The feed module contains data. Version its import URLs, leaving its
// contents and any strings from upstream publishers untouched.
for(const name of files){
  if(name==='build-feeds.mjs'||!/\.(html|mjs|css|webmanifest)$/.test(name))continue;
  const path=join('dist',name);
  const source=readFileSync(path,'utf8');
  const result=source.replace(/(['"])\.\/([\w.-]+)\1/g,(match,quote,target)=>
    versions.has(target)?quote+'./'+target+'?v='+versions.get(target)+quote:match);
  if(result!==source)writeFileSync(path,result);
}
console.log('Asset version '+build);
