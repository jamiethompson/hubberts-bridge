import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoad} from './game/road-sim.mjs';
import {makeVillage} from './game/village.mjs';
import {makeRailDay} from './game/rail.mjs';
import {drawCrew,drawHomeward} from './game/keeper-art.mjs';
import {gatePose} from './game/gate-crew.mjs';
import {vehiclePose} from './game/traffic.mjs';
import {diaryItems} from './game/diary.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {stationBay} from './game/night-shift.mjs';

function shift(iso,m){
  const v=makeVillage(null,iso),rail=makeRailDay(v);
  let seed=2;
  const road=makeRoad(()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),v);
  rail.enable(true,road);
  const step=()=>{road.update(.04,rail.locked);rail.tick(road);};
  const seek=minute=>{v.seek(minute);rail.tick(road);step();};
  seek(m);
  return {v,road,rail,crew:road.crew,step,seek};
}
function palette(crew,reduced=false){
  const colours=new Set();
  const ctx={fillRect(...numbers){assert.ok(numbers.every(Number.isFinite));colours.add(this.fillStyle);}};
  drawHomeward(ctx,crew,1,reduced);
  drawCrew(ctx,crew,1,reduced,false);
  return colours;
}

test('Keith drives in, reverses into the station bay and walks to the box after parking',()=>{
  const {crew,road,step,v}=shift('2026-12-23',305);
  assert.equal(crew.car,null);
  let fiesta,previous,turning=false,reversed=false,walked=false;
  while(v.minute<358){
    step();
    const car=crew.car;
    if(!car)continue;
    fiesta??=car;
    assert.equal(car,fiesta);
    const pose=vehiclePose(car.lane,car);
    if(previous)assert.ok(Math.hypot(previous[0]-pose[0],previous[1]-pose[1])<4);
    if(!car.parked){
      assert.ok(crew.solo);
      assert.equal(road.lanes.E.includes(car),pose[1]<=-83);
      if(pose[1]>-94)turning=true;
      if(pose[3]===-1&&previous&&pose[1]>previous[1])reversed=true;
      assert.ok(!palette(crew).has('#e1fa29'));
    }else{
      assert.deepEqual(pose,[-251,-64,0,-1]);
      assert.ok(!road.lanes.E.includes(car)&&!road.lanes.W.includes(car));
      if(crew.arriving>0&&palette(crew).has('#e1fa29'))walked=true;
    }
    previous=pose;
  }
  assert.ok(turning&&reversed&&walked&&!crew.solo);
  assert.equal(fiesta.kind,'hatch');
  assert.equal(fiesta.colour,1);
});

test('Keith drives home alone after his walk and waits for westbound traffic',()=>{
  const {crew,road,v,step,seek}=shift('2026-12-23',987);
  const fiesta=crew.car;
  assert.ok(!crew.paired&&crew.solo&&fiesta.parked);
  for(let i=0;i<800&&crew.leaving<16.8;i++)step();
  assert.ok(crew.leaving>=16.8);
  const van={kind:'van',length:24,s:125,speed:0,cruise:0};
  road.lanes.W.splice(0,road.lanes.W.length,van);
  road.update(4);
  assert.ok(fiesta.parked&&!road.lanes.W.includes(fiesta));
  van.cruise=50;
  while(v.minute<1030&&fiesta.parked)step();
  assert.equal(crew.car,fiesta);
  assert.ok(road.lanes.W.includes(fiesta)&&!fiesta.parked);
  for(let i=0;i<80;i++)step();
  assert.deepEqual(vehiclePose('W',fiesta),vehiclePose('W',{s:fiesta.s}));
  seek(319);
  assert.ok(road.lanes.E.includes(crew.car)&&!road.lanes.W.includes(fiesta));
  seek(1200);
  assert.equal(crew.car,null);
  assert.ok(!road.lanes.E.some(c=>c.staffLift));
  seek(710);
  assert.deepEqual(crew.car.driverPose,stationBay.slice(0,4));
  v.choose('2026-12-27',710);
  road.update(0);
  assert.ok(crew.standin&&!crew.car);
});

test('Both diary visits use the duty rota and skip days when Keith is off',()=>{
  const visits=iso=>diaryItems({iso,minute:604},makeSchedules()).filter(m=>m.kind.startsWith('keith-'));
  const [morning,evening]=visits('2026-12-27');
  assert.equal(morning.iso,'2026-12-28');
  assert.equal(evening.iso,morning.iso);
  const {crew,road,seek}=shift(morning.iso,morning.minute);
  assert.ok(!crew.standin&&road.lanes.E.includes(crew.car)&&crew.arriving>20);
  seek(evening.minute);
  assert.ok(crew.car.parked&&!crew.solo);
  const [,late]=visits('2026-12-25');
  assert.equal(late.minute,1353);
  assert.match(late.detail,/Alan/);
});

test('Alan straightens his vest before Keith reaches the box, with a later quiet spell',()=>{
  const {crew,step,seek,road}=shift('2026-12-23',341);
  assert.ok(crew.straighten>0&&crew.solo);
  assert.ok(palette(crew).has('#ff791a'));
  for(let i=0;i<275;i++)step();
  assert.ok(!crew.solo&&crew.straighten<0);
  seek(701);
  for(const reduced of [false,true]){
    const colours=palette(crew,reduced);
    assert.ok(colours.has('#ff791a')&&colours.has('#e1fa29'));
  }
  road.hold(true);
  step();
  assert.equal(crew.quiet,-1);
  assert.ok(crew.landingStart>0);
  assert.ok(crew.alan.progress>0);
});

test('Two cups on the landing after Keith has left and one when the stand-in is here',()=>{
  const {crew}=shift('2026-12-23',1299);
  assert.ok(crew.solo&&crew.tea>0&&crew.leaving>0);
  const colours=palette(crew);
  assert.ok(colours.has('#fa793b')&&colours.has('#72d493'));
  const relief=shift('2026-12-27',626).crew;
  assert.ok(relief.standin&&!relief.solo);
  assert.equal(relief.quiet,-1);
  const cup=palette(relief);
  assert.ok(cup.has('#fa793b')&&!cup.has('#72d493'));
});

test('A stand-in still operates the second gate. Neither keeper abandons a moving gate',()=>{
  const {crew,road}=shift('2026-12-27',625);
  for(let n=0;n<240&&!crew.closed;n++){
    road.update(.04,true);
    if(crew.walking){
      assert.equal(crew.solo,false);
      assert.ok(gatePose(crew,true)&&gatePose(crew,false));
      assert.ok(!road.occupied());
    }
    assert.ok(crew.tea<0);
  }
  assert.equal(crew.gates,1);
  assert.ok(palette(crew).has('#f6cc24'));
});

test('Late handover waits for Alan to finish his call even after the final departure',()=>{
  const {crew,road}=shift('2026-12-25',1353);
  assert.ok(crew.paired&&!crew.solo);
  road.hold(true);
  road.update(5);
  assert.equal(crew.leaving,-1);
  road.hold(false);
  road.update(4);
  assert.ok(crew.solo&&crew.leaving>=0&&crew.car.parked);
  road.hold(true);
  road.update(3);
  assert.ok(palette(crew).has('#f6cc24'));
});

test('The two workers walk to the same Fiesta. It rejoins existing traffic and a seek removes it',()=>{
  const {crew,road,step,v,seek}=shift('2026-12-25',1340);
  let actual=null,merged=false,previous;
  assert.ok(crew.handover>0&&crew.car.parked);
  for(let i=0;i<4000;i++){
    step();
    const car=crew.car;
    if(!car)break;
    const copies=road.lanes.W.filter(c=>c.staffLift);
    assert.equal(copies.length,car.parked?0:1);
    if(!car.parked){
      assert.ok(crew.solo&&(crew.leaving>=25||v.minute<100));
      actual??=car;
      assert.equal(car,actual);
      if(!car.driverPose)merged=true;
    }
    const pose=vehiclePose('W',car);
    if(previous)assert.ok(Math.hypot(previous[0]-pose[0],previous[1]-pose[1])<4);
    previous=pose;
  }
  assert.ok(actual&&merged&&!crew.car);
  v.choose('2026-12-25',1358);step();
  assert.equal(crew.car.parked,true);
  seek(1435);
  assert.equal(crew.car,null);
  assert.ok(!road.lanes.W.some(c=>c.staffLift));
});
