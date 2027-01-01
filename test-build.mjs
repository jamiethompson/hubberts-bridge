import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync,cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {patterns} from './game/bus-snapshot.mjs';

function project(t){
  const cwd=mkdtempSync(join(tmpdir(),'hubberts-build-'));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  for(const dir of ['game','scripts'])cpSync(dir,join(cwd,dir),{recursive:true});
  const output=name=>join(cwd,'dist',name);
  const read=name=>readFileSync(output(name),'utf8');
  const build=()=>{
    execFileSync('bash',['scripts/build.sh'],{cwd,env:{...process.env,HUBBERTS_OFFLINE:'1'}});
    const html=read('index.html');
    const version=/app\.mjs\?v=([a-f0-9]{16})"/.exec(html)?.[1];
    assert.ok(version);
    return {html,version};
  };
  return {cwd,output,read,build};
}

test('Each build versions the whole module graph and reuses unchanged artwork and fonts',t=>{
  const {cwd,output,read,build}=project(t);
  const inspect=()=>{
    const {html,version}=build();
    assert.ok(html.includes('./style.css?v='+version));
    const schedules=read('schedules.mjs');
    assert.ok(schedules.includes("'./build-feeds.mjs?v="+version+"'"));
    assert.ok(schedules.includes("import('./feed-reader.mjs?v="+version+"')"));
    assert.ok(schedules.includes("new URL('./feed-reader.mjs?v="+version+"'"));
    assert.ok(read('feed-reader.mjs').includes("'./parse-wtt.mjs?v="+version+"'"));
    const externalImport=source=>source.match(/import\('https:[^']+'\)/)[0];
    assert.equal(externalImport(read('radio.mjs')),externalImport(readFileSync('game/radio.mjs','utf8')));
    const ground=html.match(/\.\/ground\.png\?v=[a-f0-9]+/)[0];
    const font=html.match(/\.\/hubberts-regular\.woff\?v=[a-f0-9]+/)[0];
    const icon=JSON.parse(read('app.webmanifest')).icons[0].src;
    assert.ok(read('scene.mjs').includes(ground));
    assert.ok(read('style.css').includes(font));
    assert.ok(html.includes(icon));
    return {version,ground,font,icon};
  };
  const first=inspect();
  copyFileSync(join(cwd,'game','front.png'),join(cwd,'game','icon.png'));
  const second=inspect();
  assert.notEqual(second.version,first.version);
  assert.equal(second.ground,first.ground);
  assert.equal(second.font,first.font);
  assert.notEqual(second.icon,first.icon);

  // A stale nested import must fail validation even when the file exists.
  writeFileSync(output('app.mjs'),read('app.mjs').replace(second.version,first.version));
  assert.throws(()=>execFileSync(process.execPath,['scripts/validate-artifact.mjs'],{cwd,stdio:'pipe'}),
    /stale or missing version/);
});

test('A new asset version reopens the same saved shift, preferences and imported files',async t=>{
  const {cwd,output,build}=project(t);
  const saved=new Map();
  const storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  async function open(date){
    const {version}=build();
    const load=name=>import(pathToFileURL(output(name+'.mjs'))+'?v='+version);
    const {makeSchedules}=await load('schedules');
    const {makeVillage}=await load('village');
    const {makeRailDay}=await load('rail');
    const schedules=makeSchedules(storage);
    const village=makeVillage(storage,date,schedules.buses);
    const rail=makeRailDay(village,storage,schedules.trains,schedules.info);
    return {schedules,village,rail};
  }
  const first=await open('2027-01-13');
  first.village.save();
  first.rail.toggle();
  const retime=(route,time)=>patterns.filter(p=>p.route===route).map(p=>({...p,time}));
  const time=Date.now()-1000;
  assert.ok(first.schedules.accept('36',{time,rows:retime('36','10:31'),local:true}));
  assert.ok(first.schedules.accept('B5X',{time,rows:retime('B5X','07:23')}));
  const prior=new Map(saved);
  const feeds={
    '36':{time:time+500,rows:retime('36','10:32')},
    B5X:{time:time+500,rows:retime('B5X','07:24')}
  };
  writeFileSync(join(cwd,'game','build-feeds.mjs'),'export const buildFeeds='+JSON.stringify(feeds)+';');
  const second=await open('2027-02-01');
  assert.equal(second.village.iso,'2027-01-13');
  assert.equal(second.rail.auto,false);
  assert.equal(second.village.call(3).time,'10:31'); // explicit import
  assert.equal(second.village.call(2).time,'07:24'); // newer automatic data
  assert.deepEqual(saved,prior);
});
