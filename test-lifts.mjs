import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay} from './game/dates.mjs';
import {journeys,arrival} from './game/footfall.mjs';
import {makeSchedules} from './game/schedules.mjs';
import {makeRailDay} from './game/rail.mjs';
import {makeVillage} from './game/village.mjs';
import {makeRoad} from './game/road-sim.mjs';
import {life,residents} from './game/residents.mjs';
import {liftMoment,liftPlans} from './game/lifts.mjs';
import {vehiclePose} from './game/traffic.mjs';
const schedules=makeSchedules();
function setup(iso,minute,seed=1){
  const village=makeVillage(null,iso,schedules.buses);
  const rail=makeRailDay(village,null,schedules.trains);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const road=makeRoad(random,village);
  rail.enable(true,road);
  const step=()=>{road.update(.04,rail.locked);rail.tick(road);};
  const jump=m=>{village.seek(m);rail.tick(road);road.update(0)};
  jump(minute);
  return {village,rail,road,lift:road.lifts,step,jump};
}

test('Lifts use existing travellers and actual calls even after timetable edits',()=>{
  let count=0;
  for(let d=0;d<365;d++){
    const iso=calendarDay('2026-12-25',d);
    const trains=schedules.trains(iso);
    const riders=journeys(iso,trains);
    const plan=liftPlans(iso,trains);
    assert.ok(plan.length<=riders.length);
    for(const {train,id,drop,start} of plan){
      assert.equal(train,riders.find(t=>t.id===id)[drop?'there':'back']);
      assert.ok(train.stops&&!train.optional&&train.platform===1);
      assert.ok(start<train.at);
      count++;
    }
  }
  assert.ok(count>150);
  assert.equal(liftPlans('2026-12-25',schedules.trains('2026-12-25')).length,0);
  const iso='2026-12-29',trains=schedules.trains(iso);
  assert.equal(liftPlans(iso,trains.map(t=>({...t,stops:false}))).length,0);
  const altered=trains.map(t=>({...t,at:t.at+15,depart:t.depart+15}));
  assert.equal(liftPlans(iso,altered)[0].start,liftPlans(iso,trains)[0].start+15);
});

test('An earlier uncleared movement holds the later train and its passengers',()=>{
  const t={at:100,depart:101,id:'t'};
  const rail={info:()=>({group:{trains:[],end:90}}),result:()=>null};
  assert.equal(arrival(rail,t,110),Infinity);
});

test('The early pickup waits off the road, checks the line, then meets the returning passenger',()=>{
  const item=liftMoment('2026-12-25',schedules);
  const {village:v,rail,road,lift,step}=setup(item.iso,item.minute);
  const {train,id}=lift.job;
  assert.equal(lift.job.phase,'parked');
  const actions=new Set(),states=new Set();
  let passing=false,wrong=false,drive=false;
  for(let i=0;i<4500;i++){
    step();
    const rider=life(residents[id],v),driver=life(residents[31],v);
    states.add(rider.state);
    if(driver.pose){
      assert.ok(lift.car?.parked);
      actions.add(driver.action);
      assert.equal(lift.ride(31,vehiclePose),null);
    }
    if(lift.car?.parked){
      assert.ok(!road.lanes.S.includes(lift.car));
      if(road.lanes.S.some(c=>Math.abs(c.s-lift.car.s)<15))passing=true;
    }
    if(lift.job?.wrong&&v.minute<train.at-2&&driver.action==='wave')wrong=true;
    if(rider.pose)assert.ok(v.minute>=arrival(rail,train,v.minute));
    if(lift.job?.phase==='leaving'){
      drive=true;
      assert.ok(!driver.pose&&!rider.pose);
      assert.equal(rider.state,'riding');
    }
    if(!lift.job)break;
  }
  assert.ok(actions.has('walk')&&actions.has('stand')&&actions.has('photo'));
  assert.ok(wrong&&passing&&drive);
  assert.ok(states.has('boarding')&&states.has('alighting'));
  assert.equal(lift.car,null);
  assert.ok(rail.result(train.id)>=train.depart);
});

test('A real queue can cause a missed train. A delayed departure can save the same connection',()=>{
  const item=liftMoment('2026-12-25',schedules,true);
  for(const manual of [false,true]){
    const {village:v,rail,road,lift,step}=setup(item.iso,item.minute);
    const {train,id}=lift.job;
    assert.equal(item.rider,id);
    if(manual)rail.toggle();
    let held=false,boarded=false,walked=false,previous;
    for(let n=0;n<4000;n++){
      if(manual&&v.minute>=train.depart+10&&!rail.auto)rail.toggle();
      step();
      if(rail.gates()>0)assert.equal(road.occupied(),false);
      const car=lift.car;
      if(car&&lift.job.phase==='approach'&&car.s<55&&car.speed<1)held=true;
      const rider=life(residents[id],v);
      if(rider.pose){
        assert.ok(lift.car?.parked);
        if(previous)assert.ok(Math.hypot(previous[0]-rider.pose[0],previous[1]-rider.pose[1])<1);
        if(rider.state==='boarding'&&rider.pose[1]<35&&rider.pose[0]>-33){
          assert.ok(rail.animation(1)?.stopped);
          boarded=true;
        }
        walked=true;
      }
      previous=rider.pose;
      if(!lift.job)break;
    }
    assert.ok(walked&&held);
    assert.equal(boarded,manual);
    assert.equal(life(residents[id],v).state,manual?'away':'indoors');
    if(manual)assert.ok(rail.result(train.id)>train.depart);
    assert.ok(!road.lanes.S.some(c=>c.lift));
  }
});

test('A full approach starts beyond the traffic lights and cannot bypass the crossing',()=>{
  const iso='2026-12-29',plan=liftPlans(iso,schedules.trains(iso))[0];
  const {road,lift,rail,step}=setup(iso,plan.start-1,2);
  let moving=false,passed=false,parked=false,previous;
  for(let i=0;i<6200;i++){
    step();
    if(rail.gates()>0)assert.equal(road.occupied(),false);
    if(!lift.job){if(moving)break;continue;}
    const car=lift.car;
    if(!moving){assert.ok(car.s< -900);moving=true;}
    if(car.s>54&&car.s<130){assert.equal(rail.gates(),0);passed=true;}
    const pose=vehiclePose('S',car);
    if(previous)assert.ok(Math.hypot(pose[0]-previous[0],pose[1]-previous[1])<5);
    previous=pose;
    if(car.parked){
      parked=true;
      const objects=[];
      lift.populate(objects);
      assert.equal(objects.length,1);
      assert.ok(Math.hypot(objects[0].pose[0]-pose[0],objects[0].pose[1]-pose[1])<.1);
    }
  }
  assert.ok(moving&&passed&&parked);
  assert.equal(lift.car,null);
});

test('Diary jumps and railway mode changes leave no phantom lift or second car',()=>{
  const {jump,road,lift,rail,village}=setup('2027-01-04',0);
  const [out,back]=liftPlans(village.iso,rail.services);
  for(let i=0;i<3;i++){
    jump(out.start+1);
    assert.equal(road.lanes.S.filter(c=>c.lift).length,1);
    jump(back.estimate+5);
    assert.ok(lift.car?.parked);
    assert.equal(road.lanes.S.filter(c=>c.lift).length,0);
    jump(back.start+1);
    assert.equal(road.lanes.S.filter(c=>c.lift).length,1);
  }
  rail.enable(false,road);
  road.update(0);
  assert.equal(lift.job,null);
  assert.equal(road.lanes.S.filter(c=>c.lift).length,0);
});
