import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoad } from './game/road-sim.mjs';
import { makeVillage } from './game/village.mjs';
import { makeRailDay } from './game/rail.mjs';
import { gatePose, leaf } from './game/gate-crew.mjs';
import { drawCrew, drawHomeward } from './game/keeper-art.mjs';
import { drawGates } from './game/crossing.mjs';
import { position } from './game/geometry.mjs';
import { residents, life } from './game/residents.mjs';

function setup(seed=1) {
  const village=makeVillage();
  const road=makeRoad(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),village);
  const rail=makeRailDay(village);
  rail.enable(true,road);
  function step() {road.update(.04,rail.locked);rail.tick(road);}
  return {village,road,rail,crew:road.crew,step};
}
const ctx={fillRect(...args){assert.ok(args.every(Number.isFinite));}};

test('Village previews skip distant gates and keepers but retain a partially visible gate',()=>{
  let marks=0,view=[0,0];
  const preview={
    canvas:{width:48,height:30},
    getTransform:()=>({e:-view[0],f:-view[1]}),
    save(){},restore(){},fillRect(){marks++;}
  };
  const crew={arriving:-1,leaving:-1,quiet:-1,straighten:-1,tea:-1,
    alan:{progress:1,atRoad:0},keith:{progress:0}};
  for(const front of [false,true]) {
    drawGates(preview,.5,1,front);
    drawCrew(preview,crew,1,false,front);
  }
  assert.equal(marks,0);
  view=position(-102,-24,14);
  drawGates(preview,1,1,false);
  assert.ok(marks>0);
  marks=0;
  view=position(-109,-32,18);
  drawCrew(preview,crew,1,false,false);
  assert.ok(marks>0);
});

for(const [train,solo] of [['2S21',false],['2O22',true]]) {
  test('A complete '+(solo?'solo':'two-person')+' crossing has a hand on each moving gate',()=>{
    const {road,rail,crew,step}=setup();
    rail.watch(train,road);
    let gates=0, sequence=[], atSignal=false;
    for(let i=0;i<1200;i++) {
      step();
      for(const front of [false,true])drawCrew(ctx,crew,1,false,front);
      if(crew.walking) {
        const workers=[gatePose(crew,false),gatePose(crew,true)].filter(Boolean);
        assert.equal(workers.length,solo?1:2);
        assert.ok(!road.occupied());
        assert.equal(crew.solo,solo);
        assert.equal(crew.alan.progress,1);
        assert.equal(crew.keith.progress,solo?0:1);
      }
      if(crew.gates!==gates) {
        const south=Math.min(gates,crew.gates)>=.5;
        const worker=gatePose(crew,south);
        const [x,y,z]=worker.grip;
        const {u,v,t}=leaf(crew.gates,south);
        assert.ok(Math.abs(Math.hypot(x-u,y-v)-40)<1e-6);
        assert.equal(z,10);
        assert.ok(t>=0 && t<=1);
        const movement=(gates<crew.gates?'close':'open')+(south?' south':' north');
        if(sequence.at(-1)!==movement)sequence.push(movement);
        gates=crew.gates;
      }
      if(rail.animation(1)||rail.animation(2)) {
        assert.ok(crew.closed);
        atSignal=true;
      }
      if(atSignal && !rail.locked)break;
    }
    assert.ok(atSignal && !rail.locked && gates===0);
    assert.deepEqual(sequence,['close north','close south','open south','open north']);
    for(let i=0;i<68 && (crew.alan.progress || crew.keith.progress);i++)step();
    assert.equal(crew.alan.progress,0);
    assert.equal(crew.keith.progress,0);
  });
}

test('Keith finishes the movement before leaving. Alan cannot be on the stairs and at the gates at once',()=>{
  const {village,road,crew}=setup();
  village.seek(986);
  for(let i=0;i<220;i++)road.update(.04,true);
  assert.ok(crew.closed && !crew.solo);
  assert.equal(crew.leaving,-1);
  crew.open();
  while(!crew.clear)road.update(.04,true);
  road.release();
  for(let i=0;i<60;i++)road.update(.04);
  assert.ok(crew.leaving>=0 && crew.solo);
  road.hold(true);road.update(.8);
  assert.equal(crew.watching,false);
});

test('Off-duty and landing scenes use village time and vary between repeat days',()=>{
  const {village,road,crew}=setup();
  village.seek(987);
  for(let i=0;i<320;i++){
    road.update(.04);
    assert.ok(crew.solo);
    for(const light of [0,1]){
      drawCrew(ctx,crew,light,false,false);
      drawHomeward(ctx,crew,light,false);
    }
  }
  assert.ok(crew.watching);
  village.seek(1440+987);road.update(.04);
  assert.ok(!crew.solo);
  village.seek(1113);road.update(.04);
  assert.ok(crew.solo && !crew.watching);
  village.seek(623);
  for(let i=0;i<130;i++){
    road.update(.04);
    drawCrew(ctx,crew,1,false,false);
    assert.ok(crew.tea>=0);
  }
  road.hold(true);road.update(.04);
  assert.equal(crew.tea,-1);
});

test('The 12:58½, 13:08½ and 13:11½ can all run on time with the gates worked by hand',()=>{
  const {rail,road,step}=setup();
  rail.watch('2O14',road);
  for(let i=0;i<820;i++)step();
  assert.deepEqual(['2O14','4M13','2S15'].map(id=>rail.result(id)),[778.5,788.5,791.5]);
});

test('All 32 locals keep their appearance and routines without names or biographies',()=>{
  const {village}=setup();
  assert.equal(residents.length,32);
  for(const person of residents){
    for(const entry of [person,life(person,village)]){
      for(const field of ['name','bio','story','memories','what'])assert.ok(!(field in entry));
    }
  }
});
