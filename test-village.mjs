import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVillage, calls, stops, operators, clock, boarding, alighting } from './game/village.mjs';
import { makeRoad } from './game/road-sim.mjs';
import { life, residents, outside } from './game/residents.mjs';
import { vehiclePose } from './game/traffic.mjs';

function random(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
}
function advanceUntil(r, check, max=120) {
  for (let n=0;n<max*10;n++) {
    if(check()) return;
    r.update(0.1);
  }
  assert.fail('Timed out waiting for village event');
}
test('Published Wednesday calls in local time with the correct side of the road',()=>{
  assert.deepEqual(calls.map(r=>clock(r.minutes)+' '+r.route+' '+r.dir),
    ['02:36 M3 E','05:05 M3 W','07:22 B5X N','10:28 36 E','14:07 36 W','16:40 B5X E','17:03 M3 W','18:38 M3 E']);
  assert.equal(new Set(Object.values(stops).map(s=>s.id)).size,3);
  assert.equal(Object.keys(operators).length,3);
  const v=makeVillage();
  assert.equal(v.status(0),'Left 02:36');
  assert.equal(v.next().time,'10:28');
});
test('All eight calls reach the flag, dwell, take the right passengers and never leave early',()=>{
  for(const run of calls) {
    const v=makeVillage(), r=makeRoad(random(39+run.id),v);
    v.watch(run.id);
    const bus=v.buses()[0];
    assert.equal(bus.lane,run.from);
    const initial=bus.passengers;
    advanceUntil(r,()=>bus.doors);
    const [u,w,du,dv]=vehiclePose(bus.lane,bus);
    assert.equal(bus.lane,run.dir);
    assert.equal(bus.s,run.stop.s);
    assert.ok(Math.hypot(u+20*du-run.stop.at[0],w+20*dv-run.stop.at[1])<=14);
    assert.equal(v.status(run.id),'Boarding');
    for(const id of boarding(run.id))assert.ok(life(residents[id],v).pose);
    r.update(3);
    for(const id of alighting(run.id))assert.ok(life(residents[id],v).pose);
    advanceUntil(r,()=>bus.left);
    assert.ok(bus.left>=bus.due && bus.left-bus.arrived>=5.5);
    assert.equal(bus.passengers,initial+boarding(run.id).length-alighting(run.id).length);
    for(const id of boarding(run.id))assert.equal(life(residents[id],v).pose,null);
  }
});
test('A passenger persists through reloads, changes stops and returns on the 14:07',()=>{
  let stored;
  const storage={getItem:()=>stored,setItem:(_,value)=>{stored=value}};
  let v=makeVillage(storage),r=makeRoad(random(43),v);
  advanceUntil(r,()=>v.status(3)==='Boarding');
  r.update(0.8);
  v.save();
  const state=life(residents[0],v);
  assert.equal(state.state,'boarding');
  v=makeVillage(storage);
  r=makeRoad(random(55),v);
  assert.deepEqual(life(residents[0],v),state);
  assert.ok(v.buses()[0].doors);
  r.update(40);
  assert.equal(life(residents[0],v).state,'away');
  v.save();
  advanceUntil(r,()=>v.status(4)==='Boarding',300);
  r.update(0.8);
  assert.equal(life(residents[0],v).state,'alighting');
  assert.ok(life(residents[0],v).pose[0] < -220);
  r.update(36);
  assert.equal(life(residents[0],v).state,'indoors');
});
test('A road closure delays a scheduled bus without cancelling the incident or sending it onto the rails',()=>{
  const v=makeVillage(),r=makeRoad(()=>0.97,v,()=>17);
  advanceUntil(r,()=>r.incident?.kind==='rescue' && r.incident.age>3);
  const incident=r.incident;
  v.watch(5);
  assert.equal(r.incident,incident);
  r.update(22);
  assert.equal(v.status(5),'Delayed');
  assert.ok(v.buses()[0].s<0);
  advanceUntil(r,()=>v.record(5).left);
  assert.ok(v.record(5).left>calls[5].minutes);
});
test('A full Wednesday brings all the villagers, varied traffic and no interlock failures',()=>{
  const v=makeVillage(),r=makeRoad(random(702),v);
  v.watch(0);
  const names=new Set(),vehicles=new Set(),seen=new Set();
  let closed=false;
  for(let i=0;i<24*60*5;i++) {
    const stop=i%160<25;
    r.update(.2,stop);
    if(!stop) closed=false;
    else if(r.readyToClose())closed=true;
    if(closed) assert.ok(!r.occupied());
    for(const lane of Object.values(r.lanes)) {
      for(const [j,c] of lane.entries()) {
        if(j) assert.ok(lane[j-1].s-c.s >= (lane[j-1].length+c.length)/2-.01);
        vehicles.add(c.kind);
        if(c.doors)seen.add(c.id);
      }
    }
    if(i%5===0) for (const {person,pose} of outside(v,false)) {
      assert.ok(pose.every(Number.isFinite));
      assert.ok(Math.abs(pose[1])>23);
      names.add(person.id);
    }
  }
  assert.equal(seen.size,calls.length);
  assert.equal(names.size,residents.length);
  assert.equal(v.date,1);
  assert.equal(v.next().id,0);
  for(const kind of ['estate','taxi','learner','pickup','van','post','camper','tractor','motorbike','lorry','caravan','flatbed','bus']) assert.ok(vehicles.has(kind),kind);
});
