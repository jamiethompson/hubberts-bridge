import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {pubSessions} from './game/pub.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {dailyRounds,shops} from './game/rounds.mjs';
import {vehiclePose} from './game/traffic.mjs';
import {makeVillage} from './game/village.mjs';

const iso='2027-03-09';
const week=Array.from({length:5},(_,i)=>calendarDay(iso,i));

test('Five successive mornings rotate the supermarkets, with lunch and evening takeaways',()=>{
  const days=week.map(dailyRounds);
  const stores=days.map(jobs=>shops[jobs.find(j=>j.outcome==='crates').kind]);
  assert.deepEqual(new Set(stores),new Set(['Asda','Tesco','Sainsbury’s','Ocado','Iceland']));
  const meals=days.flat().filter(j=>j.outcome==='meal');
  assert.ok(meals.some(j=>j.start>=660&&j.start<900));
  assert.ok(meals.some(j=>j.start>=1020&&j.start<1260));
  assert.deepEqual(new Set(meals.map(j=>j.kind)),new Set(['justEat','deliveroo']));
});

test('The same passenger returns from the pub near the end of the session',()=>{
  for(const date of week){
    const jobs=dailyRounds(date);
    const [out,back]=jobs.filter(j=>j.pub);
    assert.deepEqual([out.outcome,back.outcome],['dropoff','pickup']);
    assert.equal(out.n%2,back.n%2); // Index into the two pub guest sprites.
    const arrival=back.start+back.approach;
    assert.ok(pubSessions(date).some(([open,close])=>
      out.start>=open&&out.start<back.start&&arrival>=close-30&&arrival<close));
    const local=jobs.filter(j=>!j.pub&&['pickup','dropoff'].includes(j.outcome));
    if(local.length)assert.equal(local[0].house,local[1].house);
  }
});

test('Cars, scooters and grocery vans pull in on the live lanes, serve and drive off',()=>{
  const served=new Set();
  for(const date of week)for(const job of dailyRounds(date)){
    if(!['pickup','dropoff','meal','crates'].includes(job.outcome))continue;
    if(date!==iso&&(job.outcome!=='crates'||served.has(job.kind)))continue;
    const v=makeVillage(null,date),road=makeRoad(()=>.8,v);
    v.seek(job.start);
    road.update(.04);
    const c=road.rounds.active.find(c=>c.job.start===job.start&&c.kind===job.kind);
    const lane=road.lanes[job.pub?'N':'S'];
    assert.ok(lane.includes(c)&&c.speed>0&&!c.parked);
    const fare=['pickup','dropoff'].includes(job.outcome);
    if(fare)assert.equal(c.hired,job.outcome==='dropoff');
    let hired=c.hired;
    for(let i=0;i<180&&!c.leaving;i++){
      road.update(.25);
      if(c.stage==null)continue;
      assert.ok(lane.includes(c)&&c.s===job.stop&&c.speed===0);
      assert.notDeepEqual(vehiclePose(c.dir,c),vehiclePose(c.dir,{s:c.s}));
      if(job.outcome==='meal')assert.ok(c.parked);
      if(fare){
        assert.ok(c.hazards);
        if(hired!==c.hired)assert.ok(c.door);
        hired=c.hired;
      }
      served.add(c.kind);
    }
    road.update(.5);
    assert.ok(c.leaving&&c.speed>0&&c.s>job.stop&&!road.rounds.active.includes(c));
    assert.ok(!c.hazards&&!c.door&&!c.parked);
    if(fare)assert.equal(c.hired,job.outcome==='pickup');
  }
  for(const kind of ['justEat','deliveroo','taxi','uber',...Object.keys(shops)])assert.ok(served.has(kind));
});

test('Seeking replaces a parked scooter with the booked pub car, then clears both lanes',()=>{
  const v=makeVillage(null,iso),road=makeRoad(()=>.8,v),jobs=dailyRounds(iso);
  const visit=job=>{
    v.seek(job.start+job.approach+4);
    road.rounds.update(0);
    return road.rounds.active.find(c=>c.job.start===job.start);
  };
  const scooter=visit(jobs.find(j=>j.outcome==='meal'));
  assert.ok(scooter.parked);
  const car=visit(jobs.find(j=>j.pub&&j.outcome==='pickup'));
  assert.ok(road.lanes.N.includes(car)&&!car.hired&&!road.lanes.S.includes(scooter));
  v.seek(180);
  road.update(.04);
  assert.equal(road.rounds.active.length,0);
  assert.ok(![...road.lanes.S,...road.lanes.N].some(c=>c.delivery));
});
