import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSchedules, feedDownloads } from './game/schedules.mjs';
import { extractFeed } from './game/feed-extract.mjs';
import { decodeFeed } from './game/feed-reader.mjs';
import { patterns } from './game/bus-snapshot.mjs';

const date='2027-01-13';
const xml=`<TransXChange>
 <JourneyPatternSections>
  <JourneyPatternSection id="leg"><JourneyPatternTimingLink id="link">
   <To><StopPointRef>2700LHBB5863</StopPointRef></To>
   <RunTime>PT33M</RunTime>
  </JourneyPatternTimingLink></JourneyPatternSection>
 </JourneyPatternSections>
 <Services><Service>
  <ServiceCode>local</ServiceCode>
  <OperatingPeriod><StartDate>2026-12-14</StartDate></OperatingPeriod>
  <OperatingProfile><DaysOfWeek><Wednesday/></DaysOfWeek></OperatingProfile>
  <Lines><Line id="line"><LineName>36</LineName></Line></Lines>
  <JourneyPattern id="pattern"><JourneyPatternSectionRefs>leg</JourneyPatternSectionRefs></JourneyPattern>
 </Service></Services>
 <VehicleJourneys><VehicleJourney>
  <ServiceRef>local</ServiceRef><LineRef>line</LineRef><JourneyPatternRef>pattern</JourneyPatternRef>
  <DepartureTime>10:00:00</DepartureTime>
 </VehicleJourney></VehicleJourneys>
</TransXChange>`;
const departure=s=>s.buses(date).find(b=>b[6]===3)?.[0];

test('Blocked feeds wait a day across reloads unless the player requests a refresh',t=>{
  const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  let now=Date.now(),checks=0;
  t.mock.method(Date,'now',()=>now);
  const count=()=>checks++;
  makeSchedules(store).refresh(false,count);
  assert.equal(checks,4);
  const again=makeSchedules(store);
  again.refresh(false,count);
  assert.equal(checks,4);
  assert.match(again.summary('36',date),/Unavailable.*Bundled/);
  again.refresh(true,count);
  assert.equal(checks,8);
  now+=86400000;
  makeSchedules(store).refresh(false,count);
  assert.equal(checks,12);
});

test('Local file retimes just one route, survives reload, and never invokes fetch',async t=>{
  const network=t.mock.method(globalThis,'fetch',()=>{throw Error('Unexpected network access');});
  const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
  const s=makeSchedules(store);
  const others=s.buses(date).filter(b=>b[1]!=='36');
  const file=new File([xml],'operator.xml');
  assert.equal(await s.importFile('36',file),true);
  assert.equal(s.changed,true);
  assert.equal(s.running,false);
  assert.equal(departure(s),'10:33');
  assert.match(s.summary('36',date),/Imported/);
  assert.deepEqual(s.buses(date).filter(b=>b[1]!=='36'),others);
  assert.equal(m.size,1);
  assert.ok(![...m.values()][0].includes('operator.xml'));
  s.applied();
  assert.equal(await s.importFile('B5X',file),false);
  assert.equal(await s.importFile('36',new File(['bad'],'x.xml')),false);
  assert.equal(await s.importFile('other',file),false);
  assert.equal(s.changed,false);
  assert.match(s.summary('36',date),/File not recognised.*Imported/);
  assert.equal(departure(makeSchedules(store)),'10:33');
  assert.equal(network.mock.callCount(),0);
});

test('Reading a large local archive starts with the ZIP directory, never a full read or URL',async()=>{
  for(const key of ['rail','M3']){
    const size=96_000_000,reads=[];
    const file={size,slice(start,end){
      reads.push([start,end]);
      return new Blob([new Uint8Array(end-start)]);
    }};
    let requests=0;
    await assert.rejects(extractFeed(key,()=>{requests++;},file),/Invalid/);
    assert.equal(requests,0);
    assert.deepEqual(reads,[[size-262144,size]]);
  }
});

test('Direct refresh fetches public data without credentials and parses it like a local file',async()=>{
  const source=await extractFeed('36',async(url,opts)=>{
    assert.equal(url,feedDownloads['36']);
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.mode,'cors');
    assert.equal(opts.referrerPolicy,'no-referrer');
    return new Response(xml);
  });
  assert.deepEqual(await decodeFeed('36',source).then(r=>r.rows),
    await decodeFeed('36',await extractFeed('36',null,new Blob([xml]))).then(r=>r.rows));
});

test('A deliberate local import wins over an earlier network request still in flight',async t=>{
  let remote;
  const previous=globalThis.Worker;
  t.after(()=>{if(previous===undefined)delete globalThis.Worker;else globalThis.Worker=previous;});
  globalThis.Worker=class{
    postMessage({key,file}){
      if(file){
        const rows=patterns.filter(p=>p.route===key).map(p=>p.id===3?{...p,time:'10:34'}:p);
        this.onmessage({data:{key,data:{rows,time:Date.now(),local:true}}});
      }else if(key==='36'){
        remote=()=>this.onmessage({data:{key,data:{
          rows:patterns.filter(p=>p.route===key),time:Date.now()+1000
        }}});
      }else this.onmessage({data:{key,error:true}});
    }
    terminate(){}
  };
  const s=makeSchedules();
  s.refresh(true);
  assert.equal(s.running,true);
  assert.ok(await s.importFile('36',new Blob([xml])));
  remote();
  assert.equal(s.running,false);
  assert.equal(departure(s),'10:34');
  assert.match(s.summary('36',date),/Imported/);
});
