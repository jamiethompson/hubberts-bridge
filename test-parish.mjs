import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoad} from './game/road-sim.mjs';
import {makeVillage,boarding,alighting} from './game/village.mjs';
import {makeRailDay} from './game/rail.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {calendarDay} from './game/dates.mjs';
import {binDay,workDay,workPhase,flowRate,parseWorks,missesMarket,weekday} from './game/parish.mjs';
import {readGauge} from './game/water.mjs';
import {diaryItems} from './game/diary.mjs';
import {farmDay} from './game/fields.mjs';
import {life,residents} from './game/residents.mjs';
import {journeys} from './game/footfall.mjs';
import {hitsRoadworks} from './game/street-art.mjs';
import {position} from './game/geometry.mjs';
const s=makeSchedules();
function game(iso,seed=1){
  const v=makeVillage(null,iso,s.buses);
  const rail=makeRailDay(v,null,s.trains);
  const road=makeRoad(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),v);
  rail.enable(true,road);
  return {v,rail,road};
}
test('Local records cover both bin days, caddies, the Christmas cycle and projected dates',()=>{
  const collection=d=>binDay(d).collection;
  assert.equal(collection('2027-01-06').round.key,'north');
  assert.equal(collection('2027-01-07').round.key,'south');
  assert.equal(collection('2027-01-08'),null);
  assert.deepEqual(['2026-12-30','2027-01-06','2027-01-13','2027-01-20','2027-01-27'].map(d=>collection(d).bin),
    ['purple','green','blue','green','purple']);
  assert.equal(collection('2026-10-15').food,false);
  assert.equal(collection('2026-10-22').food,true);
  assert.equal(collection('2027-07-07').verified,false);
  assert.equal(binDay('2027-01-10').homes[1].age,3);
});
test('The survey weights the measured road by direction and hour',()=>{
  assert.deepEqual(flowRate('E',450).row.slice(0,2),[452,55]);
  assert.equal(flowRate('W',450).row[0],281);
  assert.equal(flowRate('E',734).row[0],133);
  assert.ok(flowRate('E',450).scale>flowRate('E',734).scale*2);
  assert.ok(!flowRate('E',1260).row);
});
test('Date-specific works, clear periods and local permit imports',()=>{
  const permit=workDay('2027-01-07');
  assert.equal(workDay('2027-03-01'),null);
  assert.equal(workPhase(permit,455),'S');
  assert.equal(workPhase(permit,465),'clear');
  assert.equal(workPhase(permit,470),'N');
  assert.equal(workPhase(workDay('2026-12-25'),450),'off');
  const data={street_name:'Langrick Road',area_name:'Hubberts Bridge',work_reference_number:'abc-345',traffic_management_type:'multi-way signals',proposed_start_date:'2027-03-02',proposed_end_date:'2027-03-09'};
  const inputs=[data,{...data,area_name:'Wrong Village'},{...data,status:'cancelled'},{...data,proposed_end_date:'2026-09-01'}];
  assert.deepEqual(parseWorks(inputs),[{start:'2027-03-02',end:'2027-03-09',ref:'abc-345'}]);
  assert.deepEqual(parseWorks(inputs.slice(1)),[]);
});
test('Roadworks targets cover the crew, van, excavation, cones and both lights at either zoom',()=>{
  for(const scale of [1,1.5,2,4]){
    const hit=(...point)=>hitsRoadworks(...position(...point),scale);
    for(const point of [[-116,-569,15],[-111,-551,8],[-117,-593,10],[-113,-562],[-110,-536],
      [-118,-612,6],[-126,-548,3],[-118,-508],[-104,-641,18],[-148,-477,18]]){
      assert.ok(hit(...point),'Missed '+point+' at scale '+scale);
    }
    for(const point of [[-135,-550],[-95,-591],[-126,-675],[-126,-440]]){
      assert.ok(!hit(...point),'Outside the works at '+point+' at scale '+scale);
    }
  }
});
test('Gauge uses upstream stage, timestamp order and relative trend',()=>{
  const item=(hour,value)=>({measure:'test/E1662-level-stage-i-15_min-mASD',dateTime:'2026-12-25T'+hour+':00:00Z',value});
  const wet=readGauge([item(11,.2),item(14,2.9),item(15,'missing')]);
  assert.equal(wet.trend,'rising');assert.equal(wet.level,1);
  assert.ok(readGauge([item(12,.16)]).level<0);
  assert.throws(()=>readGauge([]));
});
test('The bus returns laden and an occasional late shopper stays home',()=>{
  const {v}=game('2026-12-23');
  v.seek(848);
  assert.ok(life(residents[0],v).shopping);
  let missed;
  for(let i=0;i<49;i++){
    const d=calendarDay('2026-12-23',i);
    if(missesMarket(d))missed=d;
  }
  assert.equal(weekday(missed),3);
  v.choose(missed,631);
  assert.equal(life(residents[2],v).state,'missed');
  assert.equal(boarding(3,missed).length,2);
  assert.equal(alighting(4,missed).length,2);
});
test('Station footfall is sparse, consistent and uses real stops in both directions',()=>{
  let count=0;
  for(let i=0;i<365;i++){
    const iso=calendarDay('2026-12-13',i);
    const trips=journeys(iso,s.trains(iso));
    assert.deepEqual(trips,journeys(iso,s.trains(iso)));
    for(const {there,back} of trips){
      assert.ok(there.stops&&back.stops&&there.platform!==back.platform&&there.at<back.at);
      count+=2;
    }
  }
  assert.ok(count>850&&count<1000);
  assert.equal(journeys('2026-12-27',s.trains('2026-12-27')).length,0);
});
test('Diary jump times are valid, with fieldwork and a Sunday mooring visit',()=>{
  const {v}=game('2026-12-25');
  const diary=diaryItems(v,s);
  for(const item of diary) {
    assert.ok(item.minute>=0&&item.minute<1440);
    assert.ok(item.at.every(Number.isFinite));
  }
  const food=diary.find(m=>m.kind==='food'),south=diary.find(m=>m.kind==='bin'&&!m.north);
  assert.equal(food.minute,south.minute+20);
  assert.equal(food.iso,south.iso);
  assert.equal(food.food,true);
  assert.equal(diary.find(m=>m.kind==='boat').iso,'2026-12-27');
  assert.equal(farmDay('2026-12-29').kind,'lifter');
  assert.equal(farmDay('2027-08-06').kind,'combine');
});
test('Food visit lands on the split lorry and the pre-launch round still uses the old body',()=>{
  const {v}=game('2026-12-25');
  const view=diaryItems(v,s).find(m=>m.kind==='food');
  for(const iso of ['2026-10-15',view.iso]){
    const {v,road}=game(iso);
    const run=binDay(iso).collection;
    v.seek(run.food?view.minute:run.start);
    road.parish.update(0);
    const truck=road.parish.truck;
    assert.equal(truck.kind,run.food?'splitRefuse':'refuse');
    assert.equal(truck.haltAt,run.food?view.stop:run.round.stops[0]);
    assert.equal(truck.food,run.food);
    assert.equal(truck.bin,run.bin);
  }
});
test('Seven shifts with bin lorries, beet trailers, temporary lights and passenger trains',()=>{
  let seed=825;
  const seen=new Set();
  for(const iso of ['2026-12-30','2026-12-31','2027-01-06','2027-01-07','2027-01-14','2026-12-29','2027-08-06']){
    const {v,rail,road}=game(iso,seed++);
    v.seek(150);
    const lifts=new Set(),buses=new Set(),lorries=new Set();
    for(let i=0;i<31500;i++){
      road.update(.04,rail.locked);rail.tick(road);
      if(rail.gates()>0)assert.ok(!road.occupied());
      const {signal,truck}=road.parish;
      if(truck){
        assert.ok(road.lanes.S.includes(truck));
        lorries.add(truck);
        if(truck.stage>0)lifts.add(truck.index);
      }
      let north=false,south=false;
      for(const [d,l] of Object.entries(road.lanes))for(let j=0;j<l.length;j++){
        const c=l[j];
        if(c.doors)buses.add(c.id);
        seen.add(c.kind);
        if(d==='S'&&c.s< -399&&c.s> -526)south=true;
        if(d==='N'&&c.s>399&&c.s<526)north=true;
        if(j)assert.ok(l[j-1].s-c.s>=(l[j-1].length+c.length)/2-.01,iso+' '+d+' '+v.minute);
      }
      if(signal!=='off')assert.ok(!(north&&south));
    }
    assert.equal(buses.size,v.calls.length,iso);
    assert.equal(rail.info().count,rail.services.length,iso);
    const run=binDay(iso).collection;
    if(run){
      assert.equal(lorries.size,1,iso);
      const [lorry]=lorries;
      assert.equal(lorry.kind,'splitRefuse');
      assert.equal(lorry.bin,run.bin);
      assert.equal(lorry.food,true);
      assert.equal(lifts.size,run.round.stops.length,iso);
    }
  }
  assert.ok(seen.has('grain')&&seen.has('beet'));
});
