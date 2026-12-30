import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {makeSwan,swanDay,swanScene} from './game/swan.mjs';

const iso='2027-01-12';
function scene(age=0) {
  const clock={iso,minute:swanDay(iso)+age,revision:0};
  const lanes={E:[],W:[]};
  const swan=makeSwan(clock,lanes);
  function tick(dt,incident) {
    clock.minute+=dt;
    swan.update(dt,incident);
  }
  return {swan,clock,lanes,tick};
}

test('A rare daytime visit uses the village date, independently of the traffic RNG',()=>{
  const year=Array.from({length:365},(_,i)=>calendarDay('2027-01-01',i));
  const visits=year.map(swanDay).filter(t=>t!=null);
  assert.ok(visits.length>10&&visits.length<40);
  assert.ok(visits.every(t=>t>=510&&t<900));
  assert.deepEqual(year.toReversed().map(swanDay).filter(t=>t!=null).reverse(),visits);
  const legacy=makeSwan();
  legacy.update(10);
  legacy.draw();
  assert.equal(legacy.blocking,false);
});

test('The encounter waits for a gap, gives priority to an accident and can be sought',()=>{
  const {swan,clock,tick}=scene(-1);
  tick(0); assert.equal(swan.blocking,false);
  tick(2,{kind:'rescue'}); assert.equal(swan.blocking,false);
  tick(.04); assert.equal(swan.age,0);
  tick(48); assert.equal(swan.blocking,false);
  clock.minute=swanDay(iso)+19;
  clock.revision++;
  tick(0); assert.equal(swan.age,19);
  clock.iso=calendarDay(iso,1);
  tick(0); assert.equal(swan.age,null);
  assert.equal(swan.blocking,false);
  const busy=scene();
  busy.tick(20,{kind:'rescue'}); busy.tick(1);
  assert.equal(busy.swan.blocking,false);
});

test('Traffic already over each line can leave before the swan or its escort enters',()=>{
  const {swan,lanes,tick}=scene();
  const east={s:swan.stop.E-13,length:48};
  const west={s:swan.stop.W+1,length:20};
  lanes.E.push(east);
  lanes.W.push(west);
  tick(0);
  assert.ok(swan.blocking);
  assert.equal(swan.age,null);
  lanes.W.length=0;
  tick(.1); assert.equal(swan.age,null);
  east.s=swan.stop.E+200;
  tick(.1); assert.equal(swan.age,0);
  tick(4.8); tick(.3); assert.ok(swan.age<5);
  lanes.E.length=0;
  tick(.3); assert.ok(swan.age>=5);
  const jam=scene(15);
  jam.lanes.W.push(west);
  jam.tick(20); assert.equal(jam.swan.blocking,false);
});

test('Two tentative approaches, two retreats, one voluntary departure',()=>{
  const at=(t,role)=>swanScene(t).find(a=>a.role===role);
  assert.deepEqual(swanScene(3).map(a=>a.role),['bird']);
  for(const [t,role] of [[18.3,'first'],[28.4,'second']]) {
    assert.equal(at(t-.1,role).action,'inspect');
    assert.equal(at(t+.3,'bird').action,'charge');
    assert.equal(at(t+.3,role).action,'stop');
    for(const officer of ['first','second'])
      assert.ok(at(t+2,officer).at[0]>at(t,officer).at[0]);
  }
  assert.equal(at(35,'bird').action,'fly');
  assert.equal(at(42,'first'),undefined);
  assert.equal(at(42,'second'),undefined);
  assert.ok(at(43,'car').at[0]>at(42,'car').at[0]);
  assert.deepEqual(swanScene(48),[]);
});

test('The working A1121 queues both ways, then releases both vehicles',async()=>{
  const {makeVillage}=await import('./game/village.mjs');
  const {makeRoad}=await import('./game/road-sim.mjs');
  let seed=1;
  const v=makeVillage(null,iso);
  const road=makeRoad(()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),v);
  v.seek(swanDay(iso));
  road.update(18);
  assert.ok(road.swan.age>10);
  assert.equal(road.preparing,false);
  assert.ok(!road.incident);
  const queue=['E','W'].map(d=>{
    const front=road.lanes[d].find(c=>c.speed===0);
    assert.ok(front);
    const stop=road.swan.stop[d]-Math.max(0,(front.length-20)/2);
    assert.ok(Math.abs(front.s-stop)<.01);
    return [front,front.s];
  });
  road.update(34);
  assert.equal(road.swan.blocking,false);
  for(const [car,stop] of queue)assert.ok(car.s>stop+50);
});
