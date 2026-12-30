import test from 'node:test';
import assert from 'node:assert/strict';
import {diaryItems} from './game/diary.mjs';
import {schoolRun,driveway,seesTrain,makeSchoolRun} from './game/school-run.mjs';
import {position} from './game/geometry.mjs';
import {life,residents} from './game/residents.mjs';
import {familyAt} from './game/school-drive.mjs';
import {loadHolidays} from './game/holidays.mjs';
import {bundledHolidays} from './game/holiday-snapshot.mjs';
import {makeVillage} from './game/village.mjs';
import {makeRailDay} from './game/rail.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {vehiclePose} from './game/traffic.mjs';
const schedules=makeSchedules();
function fixture(iso='2027-01-05',minute=445,seed=1){
  const v=makeVillage(null,iso,schedules.buses),rail=makeRailDay(v,null,schedules.trains);
  const road=makeRoad(()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296),v);
  rail.enable(true,road);
  v.seek(minute);
  road.update(0);
  rail.tick(road);
  const step=()=>{road.update(.04,rail.locked);rail.tick(road);};
  return {v,rail,road,school:road.school,step};
}

test('The Diary goes from the Christmas break to two moments on the same school day',()=>{
  const entries=diaryItems({iso:'2026-12-25',minute:760},schedules);
  const a=entries.find(e=>e.kind==='school'),b=entries.find(e=>e.kind==='homeward');
  assert.equal(a.iso,'2027-01-05');
  assert.equal(a.iso,b.iso);
  const plan=schoolRun(a.iso);
  assert.deepEqual(plan,schoolRun(a.iso));
  assert.equal(plan.legs[0].start+1,a.minute);
  const {school}=fixture(b.iso,b.minute);
  assert.equal(school.phase,'inbound');
  assert.equal(school.car.passengers,2);
  assert.ok(school.car.s<0);
  const reduced=diaryItems({iso:a.iso,minute:0},schedules,true).find(e=>e.kind==='homeward');
  assert.ok(fixture(reduced.iso,reduced.minute).school.car.s>600);
  for(const day of ['2026-12-25','2027-01-09','2027-02-19','2027-05-03','2031-01-07'])
    assert.equal(schoolRun(day),null);
});

test('A forgotten PE bag goes back through the door and returns with the same child',()=>{
  const {school}=fixture();
  const {leg,plan}=school;
  assert.equal(plan.forgot,true);
  const at=t=>familyAt(school,leg.start+t);
  const child=t=>at(t).people.find(person=>person.i===2);
  assert.equal(at(-1).people.length,0);
  assert.equal(at(8.5).people.length,3);
  assert.equal(child(8.5).kit,false);
  assert.equal(child(11).action,'run');
  assert.equal(child(14),undefined);
  assert.equal(at(14).car.passengers,1);
  assert.equal(child(17).kit,true);
  assert.equal(at(22).car.rightDoor,1);
  assert.equal(at(28).car.passengers,2);
  assert.ok(at(28).car.driver);
  assert.equal(at(28).people.length,0);
  const pm={plan,phase:'parked',leg:plan.legs[1],parkedAt:993};
  assert.equal(familyAt(pm,993).car.passengers,2);
  const home=familyAt(pm,1000);
  assert.equal(home.people.length,3);
  assert.equal(home.people.find(p=>p.i===2).kit,true);
  assert.equal(home.car.passengers,0);
  assert.equal(familyAt(pm,1013).people.length,0);
});

test('One Shuttle does both trips in live traffic with no gate violations or duplicate passengers',()=>{
  const {v,school,rail,road,step}=fixture();
  let previous,centre,waited=false,waved=false;
  const phases=[],passengers=[];
  for(let n=0;n<22000;n++){
    step();
    const car=school.car;
    const copies=[...road.lanes.N,...road.lanes.S].filter(c=>c.school);
    assert.ok(copies.length<=1);
    if(rail.gates()>0)assert.equal(road.occupied(),false);
    if(school.phase!==previous){
      phases.push(school.phase);
      previous=school.phase;
      if(car&&['pullingOut','inbound'].includes(previous))passengers.push(car.passengers);
      if(previous==='parked'){
        assert.ok(Math.hypot(centre[0]-driveway[0],centre[1]-driveway[1])<1);
        if(!school.leg.drop)break;
      }
    }
    if(!car){centre=null;continue;}
    const p=vehiclePose(car.lane,car);
    // Reverse the extra Langrick Road projection before checking speed.
    const roadY=y=>y>=-744?y:-744+(y+744)/1.86;
    if(centre)assert.ok(Math.hypot(p[0]-centre[0],roadY(p[1])-roadY(centre[1]))<3,'Continuous position at '+v.minute);
    centre=p;
    if(car.passengers&&car.speed===0&&rail.locked)waited=true;
    if(seesTrain(car,rail)){
      assert.ok(car.passengers&&rail.gates()===1);
      waved=true;
    }
  }
  const trip=['home','pullingOut','outbound','away','inbound','reversing','parked'];
  assert.deepEqual(phases,[...trip,...trip]);
  assert.deepEqual(passengers,[2,0,0,2]);
  assert.ok(waited&&waved);
  assert.equal(school.car,null);
});

test('The driver lets traffic pass before turning, keeping only following traffic back',()=>{
  const plan=schoolRun('2027-01-05');
  const village={iso:plan.iso,revision:1,minute:plan.legs[0].depart};
  const lanes={N:[{s:-685,length:20}],S:[]};
  const school=makeSchoolRun(village,lanes);
  school.update();
  assert.equal(school.phase,'home');
  village.minute+=3;
  school.update();
  assert.ok(school.holdNorth<lanes.N[0].s);
  lanes.N.length=0;
  school.update();
  assert.equal(school.phase,'pullingOut');
  village.revision++;
  village.minute=plan.legs[1].back+31;
  school.update();
  assert.equal(lanes.N.length,0);
  assert.equal(school.phase,'inbound');
  school.car.s=642;
  assert.equal(school.limit({s:674,length:25},'S'),Infinity);
  assert.equal(school.limit({s:610,length:20},'S'),674);
  lanes.N.push({s:-688,length:23});
  school.car.s=742;
  school.update();
  assert.equal(school.phase,'inbound');
  lanes.N.length=0;
  school.update();
  assert.equal(school.phase,'reversing');
  assert.equal(school.car.reversing,true);
});

test('Jumping between the two Diary trips, home and a holiday leaves no phantom car',()=>{
  const {v,school,road}=fixture();
  const [am,pm]=school.plan.legs;
  for(let i=0;i<4;i++){
    for(const [time,count] of [[am.depart+14,2],[pm.depart+13,0],[pm.back+23,2]]){
      v.seek(time);road.update(0);
      assert.equal(school.car.passengers,count);
      assert.equal(road.occupied(),false);
      assert.equal(Object.values(road.lanes).flat().filter(c=>c.school).length,1);
    }
    v.seek(am.start);road.update(0);
    assert.equal(school.car,null);
    assert.equal(school.phase,'home');
  }
  v.seek(pm.back+12);road.update(0);
  v.choose('2027-01-09',am.depart);road.update(0);
  assert.equal(school.plan,null);
  assert.equal(Object.values(road.lanes).flat().filter(c=>c.school).length,0);
  assert.equal(familyAt(school,v.minute).people.length,0);
});

test('A published one-off bank holiday can cancel a run before the car leaves',()=>{
  const {school,road}=fixture();
  const rows=bundledHolidays.filter(h=>h.date.startsWith('2027-')).concat({date:'2027-01-05',title:'Fixture only'});
  try{
    assert.ok(school.plan);
    loadHolidays({getItem:()=>JSON.stringify({time:Date.now(),rows})});
    road.update(0);
    assert.equal(school.plan,null);
  }finally{
    loadHolidays(null);
  }
  road.update(0);
  assert.ok(school.plan);
});

test('The postie stays on the verge past the school driveway and the cottage roof',()=>{
  let steps=0;
  for(let minute=458;minute<=512;minute+=.25){
    const {pose}=life(residents[13],{iso:'2027-01-05',minute});
    if(!pose)continue;
    const [x,y]=position(...pose.slice(0,2));
    if(y>=1094&&y<=1118){
      assert.ok(x>=1008&&x<=1015);
      steps++;
    }
  }
  assert.ok(steps>5);
});
