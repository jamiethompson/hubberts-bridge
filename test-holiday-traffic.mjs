import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoad} from './game/road-sim.mjs';
import {makeVillage} from './game/village.mjs';
import {caravanTime,commuterDemand} from './game/holiday-traffic.mjs';

const monday='2027-03-29',tuesday='2027-03-30';
function visit(seed){
  const village=makeVillage(null,monday);
  const road=makeRoad(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),village);
  return {village,road};
}

test('Only local bank holidays quieten the commute, and the seasonal procession has its own dates',()=>{
  for(const iso of [monday,'2026-12-28','2026-08-31']){
    assert.ok(commuterDemand(iso,450)<1);
    assert.ok(commuterDemand(iso,1020)<1);
    for(const m of [300,390,570,720,930,1110,1200])assert.equal(commuterDemand(iso,m),1);
  }
  for(const iso of [tuesday,'2026-08-03','2099-05-04']){
    assert.equal(commuterDemand(iso,450),1);
    assert.equal(caravanTime(iso),null);
  }
  assert.equal(caravanTime('2026-12-28'),null);
  assert.notEqual(caravanTime(monday),caravanTime('2026-08-31'));
});

test('A Diary visit seeds an approaching westbound group and returning removes it',()=>{
  const {village,road}=visit(23);
  const approach=caravanTime(monday)-1;
  const party=()=>road.lanes.W.filter(c=>c.touring);
  village.seek(approach);
  road.update(0);
  const group=party();
  assert.deepEqual(group.map(c=>c.kind),['caravan','camper','caravan']);
  assert.ok(group[0].s<=-125&&group[0].s>-240);
  const colours=group.map(c=>c.colour);
  const approachPositions=group.map(c=>c.s);
  road.update(7);
  assert.ok(group[0].s>0);
  assert.ok(group.every((c,i)=>c.s>approachPositions[i]));
  village.choose(tuesday,approach);
  road.update(.04);
  assert.equal(party().length,0);
  village.choose(monday,approach);
  road.update(.04);
  assert.deepEqual(party().map(c=>c.colour),colours);
  for(const d of ['E','N','S'])assert.ok(!road.lanes[d].some(c=>c.touring));
});

test('In continuous play every tow car enters off screen, joins the queue and eventually clears it',()=>{
  for(const seed of [1,4,7,11]){
    const {village,road}=visit(seed);
    village.seek(caravanTime(monday)-27);
    const seen=new Set();
    for(let n=0;n<1350;n++){
      road.update(.1);
      if(road.status().canCall)road.callPolice();
      const lane=road.lanes.W;
      assert.ok(lane.filter(c=>c.s<0).length<=7);
      for(const [i,c] of lane.entries()){
        if(!c.touring)continue;
        if(!seen.has(c))assert.ok(c.s<=-1094);
        seen.add(c);
        for(const other of [lane[i-1],lane[i+1]])if(other)
          assert.ok(Math.abs(other.s-c.s)>=(other.length+c.length)/2);
      }
      if(seen.size===3&&[...seen].every(c=>c.s>100))break;
    }
    assert.equal(seen.size,3);
    assert.ok([...seen].every(c=>c.s>100));
  }
});
