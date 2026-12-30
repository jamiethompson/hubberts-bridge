import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {nextGarden,binDay,binPads,carryingBins,setOut,bringIn,gardenTrip} from './game/parish.mjs';
import {binAt,drawStreet} from './game/street-art.mjs';
import {street} from './game/street.mjs';
import {vehiclePose} from './game/traffic.mjs';
import {makeVillage} from './game/village.mjs';
import {makeRoad} from './game/road-sim.mjs';

const season=[...Array.from({length:17},(_,i)=>calendarDay('2026-04-02',14*i)),
  '2026-12-10','2027-01-07','2027-02-04','2027-03-04'];

test('The paid round follows both 2026/27 windows, only on simulated green Thursdays',()=>{
  const actual=[];
  for(let d='2026-04-01';d<='2027-03-31';d=calendarDay(d,1)){
    const day=binDay(d).collection;
    if(day?.garden){
      actual.push(d);
      assert.equal(day.bin,'green');
      assert.equal(day.round.key,'south');
      assert.equal(day.garden.verified,false);
      assert.equal(day.garden.projected,false);
      assert.deepEqual(nextGarden(d),day.garden);
    }
  }
  assert.deepEqual(actual,season);
  assert.equal(nextGarden('2026-12-25').iso,'2027-01-07');
  assert.equal(nextGarden('2027-03-05').projected,true);
  assert.equal(nextGarden('2099-12-31'),null);
  assert.equal(nextGarden('invalid'),null);
});

test('Two fictional opt-ins wheel brown bins out and in on separate trips with separate pads',()=>{
  const [eve,day]=['2027-01-06','2027-01-07'].map(d=>binDay(d).homes[1]);
  assert.deepEqual(day.garden.houses,[0,3]);
  for(const i of [1,2])assert.equal(binAt(day.garden,i,800),null);
  for(const i of day.garden.houses){
    const {bin,food,garden}=binPads.south[i];
    for(const pt of [bin,food])assert.ok(Math.hypot(garden[0]-pt[0],garden[1]-pt[1])>=9);
    for(const [event,time] of [[eve,setOut[i]-gardenTrip],[day,bringIn(i)]]){
      for(let m=time;m<time+gardenTrip+18;m++){
        const domestic=binAt(event,i,m)?.person,brown=binAt(event.garden,i,m)?.person;
        assert.ok(!(domestic&&brown));
        assert.equal(carryingBins(event,i,m,m+1),Boolean(domestic||brown));
      }
    }
    assert.equal(binAt(day.garden,i,800).bin,'brown');
    assert.equal(binAt(day.garden,i,800).food,false);
    assert.equal(binAt(day,i,800).food,true);
    assert.equal(binAt(day.garden,i,bringIn(i)+gardenTrip+16),null);
  }
});

test('Waiting for a gap preserves the first paid stop. Time travel skips and removes stale lorries',()=>{
  const {iso,start}=nextGarden('2026-12-25');
  const village={iso,minute:start,revision:0};
  const lanes={N:[],S:[{s:271,length:20}]};
  const model=street(village,lanes);
  model.update(0);assert.equal(model.gardenTruck,null);
  village.minute+=14;lanes.S.length=0;model.update(.04);
  assert.equal(model.gardenTruck.haltAt,305);
  village.revision++;model.update(0);
  assert.equal(model.gardenTruck.haltAt,465);
  assert.equal(lanes.S.length,1);
  village.minute=start+60;village.revision++;model.update(0);
  assert.equal(lanes.S.length,0);
});

test('An ordinary morning collection hands over to the separate garden round later on',()=>{
  const {iso,start}=nextGarden('2026-12-25');
  const village={iso,minute:binDay(iso).collection.start,revision:0};
  const lanes={N:[],S:[]},model=street(village,lanes);
  model.update(0);
  const domestic=model.truck;
  assert.equal(domestic.kind,'splitRefuse');
  for(const stop of [305,347,396,465]){
    assert.equal(domestic.haltAt,stop);
    domestic.s=stop;
    model.update(8);
  }
  domestic.s+=51;model.update(.04);
  assert.equal(lanes.S.length,0);
  village.minute=start;model.update(0);
  assert.equal(model.truck,null);
  assert.equal(model.gardenTruck.bin,'brown');
  assert.equal(lanes.S[0],model.gardenTruck);
});

test('Both paid lifts render in real traffic and leave the lane clear',()=>{
  const ctx={canvas:{width:2048,height:1344},getTransform:()=>({e:0,f:0}),
    fillRect(...r){assert.ok(r.every(Number.isFinite));}};
  let seed=942;
  for(const iso of season){
    const village=makeVillage(null,iso);
    const road=makeRoad(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),village);
    village.seek(nextGarden(iso).start-8);
    const seen=new Set();
    for(let n=0;n<1250;n++){
      road.update(.04);
      const lorry=road.parish.gardenTruck;
      if(!lorry||lorry.stage<3.6||seen.has(lorry.s))continue;
      assert.equal(lorry.kind,'refuse');
      assert.equal(lorry.food,false);
      assert.ok(road.lanes.S.includes(lorry));
      drawStreet(ctx,road,village,1,true,0,true,vehiclePose);
      seen.add(lorry.s);
    }
    assert.deepEqual([...seen],[305,465],iso);
    assert.equal(road.lanes.S.some(c=>c.collect),false,iso);
  }
});
