import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDrivers,turnPose,nextBreakdown,breakdownDay} from './game/drivers.mjs';
import {driverActors} from './game/drivers-art.mjs';
import {makeVillage} from './game/village.mjs'
import {makeRoad} from './game/road-sim.mjs'
import {makeSchedules} from './game/schedules.mjs'
import {makeRailDay} from './game/rail.mjs'

const sch=makeSchedules();
function setup(iso,minute,seed=6){
 const v=makeVillage(null,iso,sch.buses),rail=makeRailDay(v,null,sch.trains)
 const r=makeRoad(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),v);
 rail.enable(true,r);
 v.seek(minute);r.update(0);rail.tick(r);
 return {v,r,rail,tick:()=>{r.update(.04,rail.locked);rail.tick(r)}};
}

function queue(day='2027-01-04'){
  const village={iso:day,minute:411,revision:1};
  const car={kind:'car',s:-185,length:20,speed:0};
  const lanes={E:[],W:[car],N:[],S:[]};
  const drivers=makeDrivers(village,lanes);
  const step=(n=1)=>{for(let i=0;i<n;i++)drivers.update(.04,false,false);};
  step();
  return {drivers,lanes,car,step};
}

test('Three-point turn rejoins the opposing lane, retaining one physical car',()=>{
  const q=Array.from({length:9},(_,i)=>queue('2027-01-0'+(i+1)))
    .find(t=>{t.step(151);return t.drivers.scene?.kind==='turn';});
  assert.ok(q);
  const {car,drivers,lanes,step}=q;
  assert.equal(drivers.limit(car,'W'),-185);
  assert.equal(drivers.limit({length:20},'E'),135);
  let previous=turnPose('W',car.s,0),reverse=false;
  while(drivers.scene){
    step();
    const pose=car.driverPose??turnPose('W',-185,7);
    assert.ok(Math.hypot(pose[0]-previous[0],pose[1]-previous[1])<1);
    assert.ok(Math.abs(Math.hypot(pose[2],pose[3])-1)<1e-6);
    reverse||=!!car.reversing;
    previous=pose;
  }
  assert.ok(reverse);
  assert.equal(lanes.E[0],car);
  assert.equal(car.s,185);
  assert.equal(lanes.W.length,0);
  assert.equal(car.driverPose,undefined);
});

test('A long queue with an occupied opposite lane leads to a look along the verge',()=>{
  const {drivers,step,lanes,car}=queue();
  lanes.E.push({kind:'estate',s:163,length:23,speed:0});
  step(207);
  assert.equal(drivers.scene.kind,'look');
  const pedestrians=[];
  driverActors(pedestrians,drivers);
  assert.equal(pedestrians.length,1);
  assert.ok(pedestrians[0].pose[1]>-76);
  step(165);
  assert.equal(drivers.scene,null);
  assert.equal(car.driverScene,undefined);
});

test('A motorist makes room once for a lorry only if the rear gap is safe',()=>{
  for(const safe of [true,false]){
    const {drivers,step,lanes,car}=queue();
    lanes.E.push({kind:'lorry',s:78,length:39,speed:30});
    lanes.W.push({kind:'estate',s:safe?-220:-211,length:23,speed:0});
    step(44);
    assert.equal(car.s,safe?-191:-185);
    assert.equal(!!drivers.scene,safe);
    step(50);
    assert.equal(car.s,safe?-191:-185);
    assert.equal(drivers.scene,null);
  }
});

test('A short flash offers an actual gap to a waiting side-road driver',()=>{
  const {drivers,step,lanes,car}=queue();
  car.s=-73;
  step(180);
  assert.equal(drivers.offer(true),false);
  lanes.N.push({kind:'car',s:-38,length:20,speed:0});
  assert.equal(drivers.offer(false),false);
  assert.equal(drivers.offer(true),true);
  assert.equal(car.driverScene,'flash');
  step(54);
  assert.equal(drivers.offer(true),false);
  assert.equal(car.driverScene,undefined);
});

test('AA and RAC patrols arrive in traffic and rejoin it after the roadside repair',()=>{
  const seen=new Set();
  for(const date of ['2026-12-27','2027-01-05']){
    const visit=breakdownDay(date);
    assert.deepEqual(visit,nextBreakdown(date,visit.minute));
    seen.add(visit.operator);
    const {r,rail,tick,v}=setup(date,visit.minute-50);
    const phases=new Set();
    let attended=false;
    for(let n=0;n<6000;n++){
      tick();
      const d=r.drivers;
      phases.add(d.phase);
      if(rail.gates()>0)assert.equal(r.occupied(),false);
      if(d.phase==='repair'){
        assert.equal(d.job.van.kind,visit.operator);
        assert.ok(!r.lanes.E.includes(d.job.car)&&!r.lanes.E.includes(d.job.van));
        const actors=[];driverActors(actors,d);
        if(actors.length===4)attended=true;
      }
      for(const lane of [r.lanes.E,r.lanes.W])
        for(let j=1;j<lane.length;j++)
          assert.ok(lane[j-1].s-lane[j].s>=(lane[j-1].length+lane[j].length)/2-.01);
      if(d.phase==='done')break;
    }
    for(const name of ['limping','responding','repair','moving','away','done'])assert.ok(phases.has(name),name);
    assert.ok(attended);
    v.seek(visit.minute);r.update(0);
    assert.ok(r.drivers.job.car.onVerge);
    v.seek(visit.minute+90);r.update(0);
    assert.equal(r.drivers.job,null);
    assert.ok(!r.lanes.E.some(c=>c.driverScene==='patrol'||c.driverScene==='fault'));
  }
  assert.equal(seen.size,2);
});
