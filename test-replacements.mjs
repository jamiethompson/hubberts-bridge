import test from 'node:test';
import assert from 'node:assert/strict';
import {diaryItems} from './game/diary.mjs';
import {pavingPhase} from './game/errands.mjs';
import {railForDate} from './game/rail-week.mjs';
import {journeys,arrival} from './game/footfall.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {makeRailDay} from './game/rail.mjs';
import {makeVillage,stops} from './game/village.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {life,residents} from './game/residents.mjs';
import {nextCoaches,replacementPlan,replacementMoment,worksDate} from './game/replacements.mjs';
const schedules=makeSchedules();
function setup(iso,minute,seed=1,trains=schedules.trains){
  const v=makeVillage(null,iso,schedules.buses);
  const rail=makeRailDay(v,null,trains);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const road=makeRoad(random,v,()=>Infinity);
  rail.enable(true,road);
  const step=()=>{road.update(.04,rail.locked);rail.tick(road);};
  const jump=m=>{v.seek(m);rail.tick(road);road.update(0)};
  jump(minute);
  return {v,rail,road,lift:road.lifts,step,jump};
}

const e='2027-01-16',w='2027-02-20';
test('Replacement dates use a single actual calling path, never a repeated day, absent feed or pass',()=>{
  const booked=railForDate(e),plan=replacementPlan(e,booked);
  const [run]=plan.runs;
  assert.equal(plan.runs.length,1);
  assert.equal(run.dir,'E');
  assert.equal(run.train.headcode,'2S05');
  assert.equal(run.destination,'Boston');
  assert.deepEqual(plan.services,booked.filter(t=>t!==run.train));
  assert.deepEqual(railForDate(e),booked);
  assert.deepEqual(run.riders,[28]);
  for(const other of [replacementPlan(e,booked,{covered:false}),replacementPlan('2027-01-17',booked),
    replacementPlan(e,[]),replacementPlan(e,booked.filter(t=>!t.stops)),replacementPlan(e,[{...run.train,optional:true}]),
    replacementPlan(e,[{...run.train,at:1230}]),replacementPlan('2027-02-14',railForDate('2027-02-14'))]){
    assert.equal(other.runs.length,0);assert.deepEqual(other.services,other.booked);
  }
  assert.equal(replacementPlan(e,[...booked,run.train]).runs.length,1);
  const {rail,v,road}=setup(e,485);
  assert(!rail.groups.some(g=>g.trains.some(t=>t.id===run.train.id)));
  assert.equal(rail.result(run.train.id),undefined);
  assert.equal(rail.info().count,0);
  assert.deepEqual(v.calls.map(t=>t.id),makeVillage(null,e,schedules.buses).calls.map(t=>t.id));
  rail.skip(road);
  assert(rail.info().next.at>run.train.at);
});
test('The dated Sunday closure has no calls, score, train or gate movement. Its coaches stay in road traffic',()=>{
  const {rail,road,v,step}=setup(worksDate,532);
  assert(rail.plan.works);assert.equal(rail.services.length,0);
  assert.equal(rail.plan.runs.length,22);
  assert(!rail.plan.runs.some(r=>r.stop));
  assert.equal(journeys(v.iso,rail.plan.booked).length,0);
  const seen=new Set();
  for(let i=0;i<24000;i++){
    step();
    if(i%5)continue;
    assert(!rail.locked);
    for(const car of [...road.lanes.E,...road.lanes.W].filter(c=>c.kind==='replacement')){
      assert.equal(car.doors,false);
      assert.equal(car.haltAt,Infinity);
      seen.add(car);
    }
  }
  assert.equal(seen.size,22);
  assert.equal(rail.info().percent,null);assert.equal(rail.info().count,0);
  assert(!rail.plan.works);assert.equal(v.iso,'2027-02-08');
  assert(rail.services.length>0);
});
test('The same passengers leave P2, walk to the kerb and board in turn. Diary seeks only create one vehicle',()=>{
  const iso='2027-03-13';
  const {rail,road,step,jump,v}=setup(iso,477);
  const run=rail.plan.runs[0],ids=run.riders;
  assert.equal(ids.length,2);
  const r=rail.replacement(run.train),phases=ids.map(()=>new Set());
  let seen=false,boarders=0;
  while(v.minute<533){
    const people=ids.map(id=>life(residents[id],v));
    for(const [i,p] of people.entries()){
      phases[i].add(p.state);
      if(p.state==='boarding'){
        assert(r.car.doors);
        assert(Math.abs(p.pose[0]-stops.E.at[0])<=12);
        assert.equal(r.car.s,stops.E.s);
      }
    }
    if(people.some(p=>p.state==='boarding'))boarders++;
    if(r.car?.doors)seen=true;
    assert(people.filter(p=>p.state==='boarding').length<2);
    step();
  }
  assert(seen&&boarders>10);
  assert.equal(r.car.passengers,10);assert(!r.car.doors);
  assert(r.left>=run.at&&r.left-r.arrived>=6);
  assert.equal(rail.result(run.train.id),undefined);
  for(const group of phases)for(const state of ['walking','waiting','boarding','away'])assert(group.has(state));
  for(let i=0;i<3;i++){
    jump(replacementMoment(run).minute);
    assert.equal(road.lanes.E.filter(c=>c.kind==='replacement').length,1);
  }
  jump(610);
  assert(!road.lanes.E.some(c=>c.kind==='replacement'));
  assert.equal(rail.replacement(run.train).left,run.at);
});
test('A queue delays the westbound coach and the lift waits for the actual passenger to walk back',()=>{
  const {rail,v,step,road,lift}=setup(w,1119,11);
  const run=rail.plan.runs[0],r=rail.replacement(run.train);
  assert.equal(run.destination,'Sleaford');
  assert(lift.job.coach);
  const person=residents[lift.job.id];
  const block={kind:'car',length:21,speed:0,cruise:0,s:67,colour:2};
  road.lanes.W.splice(0,road.lanes.W.length,block);
  while(v.minute<run.at+26)step();
  assert.equal(road.lanes.W[0],block);
  assert(r.car.s<block.s-30);assert.equal(r.car.doors,false);
  assert.equal(arrival(rail,run.train,v.minute),Infinity);
  assert.equal(life(person,v).state,'away');assert.equal(lift.job.phase,'parked');
  block.cruise=60;
  const states=new Set();
  while(v.minute<run.at+119){
    const p=life(person,v);states.add(p.state);
    if(p.state==='alighting')assert.equal(lift.job.phase,'parked');
    step();
  }
  assert(r.arrived>run.at+26);assert(r.left>=r.arrived+6);
  assert.equal(r.car.passengers,7);
  for(const state of ['alighting','boarding','riding','indoors'])assert(states.has(state),state);
  assert(!lift.job);
});
test('A feed refresh withdraws an obsolete coach and preserves normal services',()=>{
  let booked=schedules.trains(e);
  const {v,rail,road}=setup(e,482,4,()=>booked);
  assert(road.lanes.E.some(c=>c.kind==='replacement'));
  booked=booked.filter(t=>t.headcode!=='2S05');
  assert(rail.updateFeed(road));road.update(0);
  assert.deepEqual(rail.services,booked);
  assert(!road.lanes.E.some(c=>c.kind==='replacement'));
  assert(!rail.plan.runs.length);
  assert.equal(v.iso,e);
});
test('A late final coach still has to clear the road after midnight',()=>{
  const {rail,road,step,v}=setup(worksDate,1400,1,iso=>iso===worksDate?
    [{...railForDate(iso)[0],at:1436,depart:1436}]:railForDate(iso));
  const run=rail.plan.runs[0],r=rail.replacement(run.train);
  while(v.iso===worksDate)step();
  assert(!rail.plan.works);
  assert(road.lanes.W.includes(r.car));
  while(v.minute<50)step();
  assert(!road.lanes.W.includes(r.car));assert(r.left>=1440);
  assert.equal(rail.info().count,0);
});
test('The Diary includes both kerbs, engineering work, garden waste and a booked supper',()=>{
  const v={iso:'2026-12-25',minute:604};
  const items=diaryItems(v,schedules);
  const coaches=items.filter(i=>i.kind==='coach');
  assert.deepEqual(coaches.map(i=>i.iso),[e,w,worksDate]);
  assert.deepEqual(coaches.map(i=>i.minute),nextCoaches(v.iso,v.minute,schedules).map(i=>i.minute));
  assert.equal(items.find(i=>i.kind==='garden').iso,'2027-01-07');
  assert.equal(items.find(i=>i.kind==='chips').iso,'2027-01-15');
  assert(!items.some(i=>i.minute<0||i.minute>=1440));
});
test('Paving stays put during tea, a kink in the hose and inspection. One patch gets done twice',()=>{
  for(const [first,last,action] of [[143,164,'tea'],[272,307,'tea'],[359,372,'hose'],[422,438,'inspect']]){
    assert.equal(pavingPhase(first).action,action);
    assert.deepEqual(pavingPhase(first),pavingPhase(last));
  }
  assert.equal(pavingPhase(440).patch,0);
  assert.equal(pavingPhase(469).action,'patch');
  assert.equal(pavingPhase(487).patch,1);
  assert.equal(pavingPhase(487).travel,0);
  assert.equal(pavingPhase(487).action,'pack');
});

test('A saved score from before the closure keeps every unaffected departure',()=>{
  const booked=schedules.trains(e);
  const stamp=booked.map(t=>t.id+'@'+t.at+'/'+t.depart).join(',');
  const results=Object.fromEntries(booked.map(t=>[t.id,t.depart]));
  const store={getItem(){return JSON.stringify({day:0,iso:e,stamp,results});}};
  const v=makeVillage(null,e);
  const rail=makeRailDay(v,store,schedules.trains);
  assert.equal(rail.info().count,booked.length-1);
  assert.equal(rail.result('2S05'),undefined);
  assert.equal(rail.info().percent,100);
});
