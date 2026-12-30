import test from 'node:test';
import assert from 'node:assert/strict';
import {divisionReader,watchDivisions} from './game/divisions.mjs';
import {villageVisits} from './game/visits.mjs';
import {currentCamp,campDay} from './game/camp.mjs';
import {transit,flypast,nextFlypast} from './game/lancaster.mjs';
import {calendarDay} from './game/dates.mjs';

const today='2026-12-30',start=Date.parse(today+'T12:00Z');
const commons=id=>[{DivisionId:id,Date:today+'T12:05:00'}];
const lords=id=>[{divisionId:id,date:today+'T00:00:00'}];
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('Each House joins silently and ignores stale results, edits and duplicates',()=>{
  for(const [house,rows] of [['Commons',commons],['Lords',lords]]){
    const events=[],read=divisionReader(house,(...e)=>events.push(e));
    let now=start;
    const accept=data=>read(data,now+=90000,today);
    assert.ok(accept(rows(8)));
    assert.ok(accept(rows(8)));
    assert.ok(accept([]));
    assert.ok(accept(rows(7)));
    assert.ok(accept(rows(9)));
    assert.ok(accept(rows(9)));
    now+=600000;
    assert.ok(accept(rows(10)));
    assert.ok(accept(rows(11)));
    assert.deepEqual(events,[[house,9],[house,11]]);
  }
});

test('A first result after an empty poll counts, corrupt data cannot raise the vote number',()=>{
  const events=[],read=divisionReader('Commons',(house,id)=>events.push(id));
  assert.equal(read([],start,today),true);
  for(const rows of [null,{},[null],commons('4'),commons(-1),lords(7),[...commons(1),...commons(2)],
    [{DivisionId:80,Date:'2026-12-29'}],[{DivisionId:81,Date:'2026-12-31'}]]){
    assert.equal(read(rows,start+50000,today),false);
  }
  assert.ok(read(commons(2),start+90000,today));
  assert.deepEqual(events,[2]);
});

test('Polling uses London dates, isolates failures, pauses off screen and resumes quietly',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const page=new EventTarget(),win=new EventTarget(),events=[],urls=[];
  let n=0;
  const reader=watchDivisions((...event)=>events.push(event),{page,win,
    now:()=>Date.parse('2026-12-31T00:15Z')+90000*n,
    request:async url=>{
      urls.push(url);
      const lower=url.includes('commonsvotes');
      return {ok:!(lower&&n===1),json:async()=>n?(lower?commons(n):lords(n)):[]};
    }});
  const poll=async()=>{n++;t.mock.timers.tick(90000);await tick();};
  await tick();
  assert.equal(urls.length,2);
  assert.ok(urls.every(s=>s.endsWith(today)));
  await poll();
  assert.equal(reader.status.Commons,'Unavailable');
  assert.deepEqual(events,[['Lords',1]]);
  await poll();
  assert.deepEqual(events,[['Lords',1],['Commons',2],['Lords',2]]);
  const hide=hidden=>{page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'));};
  hide(true);await poll();
  assert.equal(urls.length,6);
  hide(false);await tick();
  assert.equal(events.length,3);
  assert.equal(urls.length,8);
  reader.stop();await poll();hide(false);
  assert.equal(urls.length,8);
});

function fixture(minute=607.5,iso=today){
  const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const v={iso,minute,revision:3};
  const restore=()=>{v.visits=villageVisits(v,storage);};
  restore();
  return {v,restore};
}
test('A Lords result starts a fictional winter pass immediately without changing ordinary flights',()=>{
  const {v,restore}=fixture();
  assert.equal(transit(v),null);
  assert.ok(v.visits.trigger('Lords',3766));
  assert.ok(transit(v));
  assert.equal(v.minute,607.5);
  assert.equal(v.revision,3);
  assert.equal(flypast(today),null);
  assert.equal(transit({...v,minute:606.95}),null);
  const over=transit({...v,minute:613});
  assert.equal(over.u,-126);
  assert.equal(Math.abs(over.v),0);
  assert.equal(transit({...v,minute:624}),null);
  restore();
  assert.deepEqual(transit({...v,minute:613}),over);
  assert.equal(v.visits.trigger('Lords',3766),false);
  const ordinary=nextFlypast(today);
  assert.ok(ordinary.iso>='2027-05-01'&&ordinary.iso<='2027-09-30');
  assert.equal(transit({...v,...ordinary}).u,-126);
});
test('A late vote can cross midnight, an early one never appears on the previous day',()=>{
  const {v}=fixture(1438);
  assert.ok(v.visits.trigger('Lords',10));
  assert.ok(v.visits.trigger('Commons',10));
  v.iso=calendarDay(v.iso,1);v.minute=4;
  assert.equal(transit(v).u,-126);
  assert.equal(currentCamp(v).age,1);
  assert.equal(currentCamp(v).first,1441);
  v.minute=20;
  assert.equal(transit(v),null);
  const {v:early}=fixture(1);
  assert.ok(early.visits.trigger('Lords',11));
  assert.equal(transit({...early,iso:calendarDay(today,-1),minute:1439}),null);
});
test('Travellers arrive at the village time and stay for one complete visit across reloads',()=>{
  const {v,restore}=fixture();
  assert.ok(v.visits.trigger('Commons',2538));
  assert.equal(currentCamp({...v,minute:606}),null);
  const trip=currentCamp(v);
  assert.equal(trip.phase,'arrival');
  assert.equal(trip.first,610);
  assert.equal(v.visits.trigger('Commons',2539),false);
  restore();
  assert.deepEqual(currentCamp(v),trip);
  assert.equal(v.visits.latest('Commons').id,2538);
  const phase=i=>currentCamp({...v,iso:calendarDay(today,i)})?.phase;
  assert.equal(phase(1),'stay');
  assert.equal(phase(trip.days),'departure');
  assert.equal(phase(trip.days+3),'regrowth');
  assert.equal(phase(trip.days+4),undefined);
});
test('Ordinary arrivals and bonfire nights keep their plot even when Commons votes',()=>{
  for(const d of ['2026-11-26','2026-11-06','2026-11-04']){
    const {v}=fixture(600,d);
    assert.equal(v.visits.trigger('Commons',9),false);
    assert.deepEqual(currentCamp(v),campDay(d));
    assert.ok(v.visits.trigger('Lords',9));
  }
});
test('Only 24 visits stay in memory and a blocked storage API leaves visits playable',()=>{
  const v={iso:today,minute:0};
  const inaccessible=()=>{throw Error('Storage disabled');};
  v.visits=villageVisits(v,{getItem:inaccessible,setItem:inaccessible});
  for(let n=1;n<=25;n++){
    v.minute=n*20;
    assert.ok(v.visits.trigger('Lords',n));
  }
  assert.equal(transit({...v,minute:26}),null);
  assert.ok(transit({...v,minute:46}));
  assert.ok(transit(v));
});
