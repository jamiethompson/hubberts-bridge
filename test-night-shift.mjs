import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoad} from './game/road-sim.mjs';
import {makeVillage} from './game/village.mjs';
import {makeRailDay} from './game/rail.mjs';
import {drawCrew,drawHomeward} from './game/keeper-art.mjs';
import {gatePose} from './game/gate-crew.mjs';
import {vehiclePose} from './game/traffic.mjs';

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
      if(!car.edge)merged=true;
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
