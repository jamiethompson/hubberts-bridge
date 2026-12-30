import test from 'node:test';
import assert from 'node:assert/strict';
import {makeVillage} from './game/village.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {makeRailDay} from './game/rail.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {makeListener} from './game/under-breath.mjs';
import {lastCollection,boxDay,boxState,boxView} from './game/postbox.mjs';
import {dailyRounds,bubbleTrip,homes} from './game/rounds.mjs';
import {calendarDay} from './game/dates.mjs';
import {diaryItems} from './game/diary.mjs';
import {vehiclePose} from './game/traffic.mjs';
import {position} from './game/geometry.mjs';
import {binDay,binPads,forgottenBin} from './game/parish.mjs';

function arrive(iso,m){
  const v=makeVillage(null,iso);
  const road=makeRoad(()=>.8,v);
  v.seek(m);
  road.parish.update(0);
  road.rounds.update(0);
  return {v,road};
}

test('PE20 172 has weekday and Saturday plates, no Sunday or festive lift and a working diary link',()=>{
  for(const day of [25,26,27,28])assert.equal(lastCollection('2026-12-'+day),null);
  assert.equal(lastCollection('2026-12-29'),975);
  assert.equal(lastCollection('2027-01-09'),480);
  assert.equal(lastCollection('2027-01-10'),null);
  const schedules=makeSchedules(null);
  for(const [iso,m,next,minute] of [
    ['2026-12-25',600,'2026-12-29',966],['2027-01-08',1000,'2027-01-09',471],
    ['2027-01-09',481,'2027-01-11',966]
  ]){
    const target=diaryItems({iso,minute:m},schedules).find(d=>d.kind==='postbox');
    assert.deepEqual([target.iso,target.minute,target.at],[next,minute,boxView]);
    const {road}=arrive(next,minute);
    road.update(9);
    const post=road.rounds.active.find(c=>c.job.box);
    assert.equal(post.s,post.job.stop);
    assert.ok(Math.abs(post.stage-4)<.05);
    road.update(8);
    assert.equal(road.rounds.active.includes(post),false);
    assert.ok(post.speed>0);
  }
});

test('The same seller fills the box one packet at a time, leaving others to try again after the weekend',()=>{
  const d='2027-01-09',e=boxDay(d).events.find(e=>e.count>1);
  assert.equal(e.person.id,59);
  assert.equal(boxState(d,e.at).used,e.before+1);
  assert.ok(boxState(d,e.at+10).full);
  assert.equal(boxDay(d).events.at(-1).sent,0);
  assert.ok(boxDay('2027-01-10').events.every(e=>e.sent===0));
  assert.ok(boxState('2027-01-11',974.9).full);
  assert.equal(boxState('2027-01-11',975).used,0);
  for(let i=0;i<16;i++)boxDay(calendarDay(d,i));
  assert.ok(boxState(d,e.at+10).full);
  const partial=boxDay('2027-01-07').events.find(e=>e.count>1);
  assert.ok(partial.sent<partial.count&&partial.sent>0);
});

test('Evri aims at real kerbside bins, including the one left outside over the weekend',()=>{
  let bins=0,late=0,fences=0,hands=0;
  for(let i=0;i<365;i++){
    const iso=calendarDay('2027-01-01',i),day=new Date(iso).getUTCDay();
    const rounds=dailyRounds(iso);
    for(const job of rounds.filter(j=>j.kind==='evri')){
      if(job.outcome==='bin'){
        bins++;
        if(day!==4){assert.ok([5,6,0].includes(day));assert.equal(job.house,2);late++;}
        const home=homes[job.house];
        const [u,v,du,dv]=vehiclePose('S',{s:home.s-19});
        assert.deepEqual(binPads.south[job.house].bin,home.bin);
        const [x,y]=position(u,v);
        assert.ok(home.bin[0]-x>=18);
        if(day!==4)assert.equal(forgottenBin(binDay(iso).homes[1]),true);
      }else if(job.outcome==='fence')fences++;
      else {assert.equal(job.outcome,'hand');hands++;}
    }
  }
  assert.ok(late>0&&bins>50&&fences>bins&&hands>0&&hands<50);
});

test('Vans park in traffic, drivers finish their jobs, and DPD only reaches the door from its booked minute',()=>{
  const {road,v}=arrive('2027-01-07',445);
  const stops=new Set(),waiting=new Set(),seen=new Set();
  let queued=false;
  for(let n=0;n<8100;n++){
    road.update(.1);
    for(const c of road.rounds.active) {
      assert.ok(road.lanes[c.dir].includes(c));
      if(c.stage==null)continue;
      stops.add(c);
      seen.add(c.kind);
      assert.equal(c.s,c.job.stop);
      if(c.kind==='dpd'){
        if(c.stage<0)waiting.add(c);
        if(c.stage>=6)assert.ok(v.minute>=c.job.slot);
      }
      if(c.impatient){
        assert.ok(c.hazards&&c.cruise>70);
        assert.ok(['whiteVan','prime'].includes(c.kind));
      }
      if(road.lanes[c.dir].some(q=>q.s<c.s&&q.s>c.s-42&&q.speed<1))queued=true;
    }
  }
  assert.ok(waiting.size&&queued);
  assert.deepEqual(seen,new Set(['prime','whiteVan','dpd','evri','groceries','royalMail','sainsburys','iceland','taxi','uber','justEat']));
  assert.ok([...stops].every(c=>c.leaving&&!c.hazards));
  v.seek(180);road.update(.04);
  assert.equal(road.rounds.left.length,0);
  assert.equal(road.lanes.S.some(c=>c.delivery),false);
});

test('A bubble car takes Langrick Road both ways and keeps its identity',()=>{
  const kinds=new Set();
  for(let i=0;i<365;i++){
    const iso=calendarDay('2027-01-01',i),trip=bubbleTrip(iso);
    if(!trip)continue;
    assert.ok([0,5,6].includes(new Date(iso).getUTCDay()));
    assert.ok(iso>='2027-03'&&iso<'2027-12');
    if(kinds.has(trip.kind))continue;
    kinds.add(trip.kind);
    const {road}=arrive(iso,trip.start);
    const outbound=road.lanes.S.find(c=>c.bubble);
    assert.equal(outbound.s,-1090);
    assert.equal(outbound.kind,trip.kind);
    let home;
    for(let n=0;n<200&&!home;n++){
      road.update(1);
      home=road.lanes.N.find(c=>c.bubble);
    }
    assert.ok(!road.lanes.S.includes(outbound));
    assert.equal(home.kind,outbound.kind);
    assert.equal(home.colour,outbound.colour);
    for(let n=0;n<200&&road.lanes.N.includes(home);n++)road.update(1);
    assert.ok(!road.lanes.N.includes(home));
  }
  assert.deepEqual(kinds,new Set(['isetta','messerschmitt']));
});

test('Console only notices changes once, including the camp after dark, and skips the gap after a time jump',()=>{
  const {v,road}=arrive('2027-05-13',1319);
  const rail=makeRailDay(v,null);
  const lines=[],listen=makeListener(v,line=>lines.push(line));
  listen(road,rail,0);road.update(1.2);listen(road,rail,0);listen(road,rail,0);
  assert.equal(lines.filter(l=>l.includes('washing')).length,1);
  v.choose('2027-01-07',676);road.update(.01);listen(road,rail);
  road.update(2);listen(road,rail);listen(road,rail);
  assert.equal(lines.filter(l=>l.includes('Vinted')).length,1);
  v.seek(1020);road.update(.01);listen(road,rail);
  assert.equal(lines.filter(l=>l.includes('Collected')).length,0);
});
